import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import VerifyLeetCodeContent from "@/components/verify/VerifyLeetCodeContent";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

interface VerifyLeetCodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  username: string;
  verificationCode: string;
  onVerified: () => void;
}

const VerifyLeetCodeModal = ({
  open,
  onOpenChange,
  username,
  verificationCode,
  onVerified,
}: VerifyLeetCodeModalProps) => {
  const handleCancel = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-background-secondary border-border max-h-[90vh] overflow-y-auto">
        <VisuallyHidden>
          <DialogTitle>Verify LeetCode Profile</DialogTitle>
        </VisuallyHidden>
        <VerifyLeetCodeContent
          username={username}
          verificationCode={verificationCode}
          onVerified={onVerified}
          onCancel={handleCancel}
        />
      </DialogContent>
    </Dialog>
  );
};

export default VerifyLeetCodeModal;
