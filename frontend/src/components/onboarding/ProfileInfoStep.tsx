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
import { Loader2 } from "lucide-react";
import { functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { FirebaseError } from "firebase/app";
import VisibilitySettings from "./VisibilitySettings";

const DEGREE_LEVELS = [
  { value: "bachelors", label: "Bachelor's" },
  { value: "masters", label: "Master's" },
  { value: "phd", label: "PhD" },
  { value: "other", label: "Other" },
];

const currentYear = new Date().getFullYear();
const GRADUATION_YEARS = Array.from({ length: 8 }, (_, i) => currentYear + i);

interface ProfileInfoStepProps {
  onComplete: () => void;
}

const ProfileInfoStep = ({ onComplete }: ProfileInfoStepProps) => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [degreeLevel, setDegreeLevel] = useState("");
  const [program, setProgram] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicProfile, setPublicProfile] = useState(false);
  const [leetcodeProfilePublic, setLeetcodeProfilePublic] = useState(false);

  const isValid =
    firstName.trim() &&
    lastName.trim() &&
    degreeLevel &&
    program.trim() &&
    graduationYear;

  const handleSubmit = async () => {
    if (!isValid) {
      setError("Please fill in all fields");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const saveProfile = httpsCallable(functions, "saveProfileInfo");
      await saveProfile({
        firstName,
        lastName,
        degreeLevel,
        program,
        graduationYear: parseInt(graduationYear, 10),
        publicProfile,
        leetcodeProfilePublic,
      });

      onComplete();
    } catch (err: unknown) {
      console.error("Error saving profile:", err);
      const error = err instanceof FirebaseError ? err : undefined;

      if (error?.code === "functions/failed-precondition") {
        setError("You must verify your university email first.");
      } else if (error?.code === "functions/invalid-argument") {
        setError(error.message || "Invalid profile information. Please check your inputs.");
      } else {
        setError(error?.message || "Failed to save profile. Please try again.");
      }

      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">tell us about you</h1>
        <p className="text-muted-foreground">
          This information will be visible on leaderboards.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              type="text"
              placeholder="John"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="bg-card"
              disabled={isSubmitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              type="text"
              placeholder="Doe"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="bg-card"
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="degreeLevel">Degree level</Label>
          <Select value={degreeLevel} onValueChange={setDegreeLevel} disabled={isSubmitting}>
            <SelectTrigger id="degreeLevel" className="bg-card">
              <SelectValue placeholder="Select degree level" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border z-50">
              {DEGREE_LEVELS.map((degree) => (
                <SelectItem key={degree.value} value={degree.value}>
                  {degree.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="program">Program</Label>
          <Input
            id="program"
            type="text"
            placeholder="Computer Science"
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="bg-card"
            disabled={isSubmitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="graduationYear">Expected graduation year</Label>
          <Select value={graduationYear} onValueChange={setGraduationYear} disabled={isSubmitting}>
            <SelectTrigger id="graduationYear" className="bg-card">
              <SelectValue placeholder="Select year" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border z-50">
              {GRADUATION_YEARS.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <VisibilitySettings
          publicProfile={publicProfile}
          onPublicProfileChange={setPublicProfile}
          leetcodeProfilePublic={leetcodeProfilePublic}
          onLeetcodeProfilePublicChange={setLeetcodeProfilePublic}
          disabled={isSubmitting}
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button
        onClick={handleSubmit}
        className="w-full"
        size="lg"
        disabled={isSubmitting || !isValid}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving...
          </>
        ) : (
          "Continue"
        )}
      </Button>
    </div>
  );
};

export default ProfileInfoStep;
