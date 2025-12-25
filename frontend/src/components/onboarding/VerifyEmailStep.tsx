import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Lock, Mail, Loader2, CheckCircle2, Inbox } from "lucide-react";
import {
  isSupportedUniversityDomain,
  sanitizeEmailPrefix,
  validateEmailPrefix,
} from "./emailValidation";
import { auth, db, functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { doc, onSnapshot } from "firebase/firestore";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { FirebaseError } from "firebase/app";

const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
];
const SUPPORTED_UNIVERSITY_DOMAINS = SUPPORTED_UNIVERSITIES.map((uni) => uni.domain);

type EmailState = "input" | "sending" | "waiting" | "verified";

interface VerifyEmailStepProps {
  onVerified: (email: string) => void;
}

const VerifyEmailStep = ({ onVerified }: VerifyEmailStepProps) => {
  const [emailState, setEmailState] = useState<EmailState>("input");
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [emailPrefix, setEmailPrefix] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");

  const domainIsSupported = isSupportedUniversityDomain(
    selectedDomain,
    SUPPORTED_UNIVERSITY_DOMAINS,
  );

  const fullEmail = emailPrefix && domainIsSupported ? `${emailPrefix}@${selectedDomain}` : "";
  const canSendEmail = Boolean(emailPrefix) && domainIsSupported && !emailError;

  const handleDomainChange = (value: string) => {
    setSelectedDomain(value.toLowerCase());
    setError(null);
  };

  const handleEmailChange = (value: string) => {
    const sanitized = sanitizeEmailPrefix(value);
    setEmailPrefix(sanitized);
    setError(null);

    if (!sanitized) {
      setEmailError(null);
      return;
    }

    setEmailError(validateEmailPrefix(sanitized));
  };

  const handleSendVerificationEmail = async () => {
    const prefixValidationMessage = validateEmailPrefix(emailPrefix);
    if (prefixValidationMessage) {
      setEmailError(prefixValidationMessage);
      return;
    }

    if (!domainIsSupported) {
      setError("Please select your university");
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setError("You must be signed in to verify your email");
      return;
    }

    setError(null);
    setEmailError(null);
    setEmailState("sending");

    try {
      const sendVerification = httpsCallable(functions, "sendUniversityEmailVerification");
      await sendVerification({ email: fullEmail });
      setEmailState("waiting");
    } catch (err: unknown) {
      console.error("Error sending verification email:", err);
      const error = err instanceof FirebaseError ? err : undefined;

      if (error?.code === "functions/resource-exhausted") {
        setError("Too many verification emails sent. Please try again in a few minutes.");
      } else if (error?.code === "functions/permission-denied") {
        setError("This email is already registered to another account.");
      } else {
        setError(error?.message || "Failed to send verification email. Please try again.");
      }

      setEmailState("input");
    }
  };

  const handleResendEmail = async () => {
    await handleSendVerificationEmail();
  };

  const handleUseDifferentEmail = () => {
    setEmailState("input");
    setEmailPrefix("");
    setSelectedDomain("");
    setError(null);
    setEmailError(null);
  };

  const handleContinue = () => {
    onVerified(verifiedEmail);
  };

  // Firestore real-time listener for email verification
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || emailState !== "waiting") return;

    const unsubscribe = onSnapshot(
      doc(db, "users", user.uid),
      (docSnapshot) => {
        const data = docSnapshot.data();
        if (data?.emailVerified && data?.universityEmail) {
          setVerifiedEmail(data.universityEmail);
          setEmailState("verified");
        }
      },
      (error) => {
        console.error("Error listening to user document:", error);
      }
    );

    return () => unsubscribe();
  }, [emailState]);

  // Verified state
  if (emailState === "verified") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-easy/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-easy" />
          </div>
          <h1 className="text-2xl font-bold mb-2">university email verified</h1>
        </div>

        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
              <Lock className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground">Verified email</p>
              <p className="font-medium truncate">{verifiedEmail}</p>
            </div>
          </div>
        </div>

        <p className="text-sm text-muted-foreground text-center">
          This email cannot be changed later.
        </p>

        <Button onClick={handleContinue} className="w-full" size="lg">
          Continue
        </Button>
      </div>
    );
  }

  // Waiting state
  if (emailState === "waiting") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
            <Inbox className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">check your email</h1>
          <p className="text-muted-foreground">
            We sent a verification link to
          </p>
          <p className="font-medium mt-1">{fullEmail}</p>
        </div>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Click the link in your email to verify your university account. This page will automatically update when verified.
          </AlertDescription>
        </Alert>

        <div className="space-y-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={handleResendEmail}
          >
            Resend verification email
          </Button>

          <Button
            variant="ghost"
            className="w-full"
            onClick={handleUseDifferentEmail}
          >
            Use different email
          </Button>
        </div>
      </div>
    );
  }

  // Input state
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">verify your university email</h1>
        <p className="text-muted-foreground">
          LeetBoard is limited to supported universities.
        </p>
        <p className="text-muted-foreground mt-1">
          Enter your university email to receive a verification link.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="university">University</Label>
          <Select value={selectedDomain} onValueChange={handleDomainChange}>
            <SelectTrigger id="university" className="bg-card">
              <SelectValue placeholder="Select your university" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border z-50">
              {SUPPORTED_UNIVERSITIES.map((uni) => (
                <SelectItem key={uni.domain} value={uni.domain}>
                  {uni.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">University email</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="text"
                placeholder="username"
                value={emailPrefix}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="pl-10 bg-card"
                disabled={emailState === "sending"}
              />
            </div>
            <div className="flex items-center px-3 bg-card border border-border rounded-lg text-muted-foreground text-sm">
              @{selectedDomain || "..."}
            </div>
          </div>
        </div>

        {emailError && <p className="text-sm text-destructive">{emailError}</p>}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleSendVerificationEmail}
          className="w-full"
          size="lg"
          disabled={emailState === "sending" || !canSendEmail}
        >
          {emailState === "sending" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending verification email...
            </>
          ) : (
            "Send verification email"
          )}
        </Button>
      </div>
    </div>
  );
};

export default VerifyEmailStep;
