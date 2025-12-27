import AppLayout from "@/components/layout/AppLayout";
import RoomsPreview from "@/components/rooms/RoomsPreview";

// Mock user data for layout
const mockUser = {
  displayName: "Alex Chen",
  firstName: "Alex",
  lastName: "Chen",
  leetcodeAvatar: null,
  googleAvatar: null,
};

const Rooms = () => {
  return (
    <AppLayout isLoggedIn user={mockUser}>
      <div className="px-4 py-12">
        <RoomsPreview />
      </div>
    </AppLayout>
  );
};

export default Rooms;
