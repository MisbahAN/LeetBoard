import { useState } from "react";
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
import { Lock, Mail, Loader2, CheckCircle2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  isSupportedUniversityDomain,
  sanitizeEmailPrefix,
  validateEmailPrefix,
} from "./emailValidation";

const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
];
const SUPPORTED_UNIVERSITY_DOMAINS = SUPPORTED_UNIVERSITIES.map((uni) => uni.domain);

type EmailState = "input" | "sending" | "otp" | "verifying" | "verified";

interface VerifyEmailStepProps {
  onVerified: (email: string) => void;
}

const VerifyEmailStep = ({ onVerified }: VerifyEmailStepProps) => {
  const [emailState, setEmailState] = useState<EmailState>("input");
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [emailPrefix, setEmailPrefix] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const domainIsSupported = isSupportedUniversityDomain(
    selectedDomain,
    SUPPORTED_UNIVERSITY_DOMAINS,
  );

  const fullEmail = emailPrefix && domainIsSupported ? `${emailPrefix}@${selectedDomain}` : "";
  const canSendCode = Boolean(emailPrefix) && domainIsSupported && !emailError;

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

  const handleSendCode = async () => {
    const prefixValidationMessage = validateEmailPrefix(emailPrefix);
    if (prefixValidationMessage) {
      setEmailError(prefixValidationMessage);
      return;
    }

    if (!domainIsSupported) {
      setError("Please select your university");
      return;
    }

    setError(null);
    setEmailError(null);
    setEmailState("sending");

    // Simulate sending OTP
    await new Promise((resolve) => setTimeout(resolve, 1500));
    
    // In real implementation: call Cloud Function to send OTP
    setEmailState("otp");
  };

  const handleVerifyCode = async () => {
    if (otp.length !== 6) {
      setError("Please enter the 6-digit code");
      return;
    }

    setError(null);
    setEmailState("verifying");

    // Simulate verification
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // In real implementation: call Cloud Function to verify OTP
    // For demo, any 6-digit code works
    setEmailState("verified");
  };

  const handleContinue = () => {
    onVerified(fullEmail);
  };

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
              <p className="font-medium truncate">{fullEmail}</p>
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">verify your university email</h1>
        <p className="text-muted-foreground">
          LeetBoard is limited to supported universities.
        </p>
        <p className="text-muted-foreground mt-1">
          Enter your university email to receive a 6-digit code.
        </p>
      </div>

      {emailState === "input" || emailState === "sending" ? (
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
            <p className="text-sm text-destructive">{error}</p>
          )}

          <Button
            onClick={handleSendCode}
            className="w-full"
            size="lg"
            disabled={emailState === "sending" || !canSendCode}
          >
            {emailState === "sending" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending code...
              </>
            ) : (
              "Send code"
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-card rounded-lg border border-border p-3 text-sm">
            <p className="text-muted-foreground">
              Code sent to <span className="text-foreground font-medium">{fullEmail}</span>
            </p>
          </div>

          <div className="space-y-2">
            <Label>Enter 6-digit code</Label>
            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={otp}
                onChange={(value) => setOtp(value)}
                disabled={emailState === "verifying"}
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} className="bg-card border-border" />
                  <InputOTPSlot index={1} className="bg-card border-border" />
                  <InputOTPSlot index={2} className="bg-card border-border" />
                  <InputOTPSlot index={3} className="bg-card border-border" />
                  <InputOTPSlot index={4} className="bg-card border-border" />
                  <InputOTPSlot index={5} className="bg-card border-border" />
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}

          <Button
            onClick={handleVerifyCode}
            className="w-full"
            size="lg"
            disabled={emailState === "verifying" || otp.length !== 6}
          >
            {emailState === "verifying" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying...
              </>
            ) : (
              "Verify code"
            )}
          </Button>

          <Button
            variant="ghost"
            className="w-full"
            onClick={() => {
              setEmailState("input");
              setOtp("");
              setError(null);
              setEmailError(null);
            }}
          >
            Use different email
          </Button>
        </div>
      )}
    </div>
  );
};

export default VerifyEmailStep;
