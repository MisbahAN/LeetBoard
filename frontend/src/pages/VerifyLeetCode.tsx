import { useNavigate, useLocation } from "react-router-dom";
import VerifyLeetCodeContent from "@/components/verify/VerifyLeetCodeContent";

// Generate a mock verification code
const generateVerificationCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "LB-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

const VerifyLeetCode = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Get username from navigation state or default
  const username = location.state?.username || "demo-user";
  const verificationCode = location.state?.code || generateVerificationCode();

  const handleVerified = () => {
    // In real implementation: update Firestore, mark LeetCode as verified
    navigate("/dashboard", { replace: true });
  };

  const handleCancel = () => {
    // Check if coming from onboarding or dashboard
    const fromOnboarding = location.state?.fromOnboarding;
    if (fromOnboarding) {
      navigate("/dashboard", { replace: true });
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border py-4 px-4">
        <div className="max-w-md mx-auto">
          <span className="text-sm text-muted-foreground">LeetBoard</span>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <VerifyLeetCodeContent
            username={username}
            verificationCode={verificationCode}
            onVerified={handleVerified}
            onCancel={handleCancel}
          />
        </div>
      </main>
    </div>
  );
};

export default VerifyLeetCode;
