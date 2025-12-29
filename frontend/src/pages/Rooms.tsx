import AppLayout from "@/components/layout/AppLayout";
import RoomsPreview from "@/components/rooms/RoomsPreview";
import { useAuth } from "@/contexts/AuthContext";

const Rooms = () => {
  const { user, userProfile } = useAuth();

  return (
    <AppLayout
      isLoggedIn={!!user}
      user={userProfile ? {
        displayName: userProfile.displayName,
        firstName: userProfile.firstName || '',
        lastName: userProfile.lastName || '',
        leetcodeAvatar: userProfile.leetcodeAvatar ?? null,
        googleAvatar: userProfile.photoURL ?? null,
      } : undefined}
    >
      <div className="px-4 py-12">
        <RoomsPreview />
      </div>
    </AppLayout>
  );
};

export default Rooms;
