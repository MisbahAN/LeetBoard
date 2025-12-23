import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, LogIn, Crown, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreateRoomModal from "@/components/rooms/CreateRoomModal";
import JoinRoomModal from "@/components/rooms/JoinRoomModal";
import AppLayout from "@/components/layout/AppLayout";

// Mock user data for layout
const mockUser = {
  displayName: "Alex Chen",
  firstName: "Alex",
  lastName: "Chen",
  avatarUrl: null,
};

// Mock data - would come from Firestore rooms + roomMembers collections
const mockRooms = [
  {
    id: "room-1",
    name: "UW Grind Squad",
    description: "Daily LeetCode practice group for Waterloo students",
    memberCount: 8,
    isOwner: true,
  },
  {
    id: "room-2",
    name: "FAANG Prep 2024",
    description: "Preparing for big tech interviews together",
    memberCount: 12,
    isOwner: false,
  },
  {
    id: "room-3",
    name: "CS 341 Study Group",
    description: null,
    memberCount: 5,
    isOwner: false,
  },
];

const Rooms = () => {
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);

  const handleRoomClick = (roomId: string) => {
    navigate(`/rooms/${roomId}`);
  };

  const handleCreateRoom = (name: string, description: string) => {
    // In real implementation: call Cloud Function to create room
    console.log("Creating room:", { name, description });
    setShowCreateModal(false);
  };

  const handleJoinRoom = (inviteCode: string) => {
    // In real implementation: call Cloud Function to join room
    console.log("Joining room with code:", inviteCode);
    setShowJoinModal(false);
  };

  return (
    <AppLayout isLoggedIn user={mockUser}>
      {/* Header */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">rooms</h1>
            <p className="text-sm text-muted-foreground">
              private rooms you are in
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowJoinModal(true)}
              className="gap-2"
            >
              <LogIn className="w-4 h-4" />
              Join with code
            </Button>
            <Button
              size="sm"
              onClick={() => setShowCreateModal(true)}
              className="gap-2"
            >
              <Plus className="w-4 h-4" />
              Create room
            </Button>
          </div>
        </div>
      </div>

      {/* Room List */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {mockRooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-semibold mb-2">No rooms yet</h2>
            <p className="text-muted-foreground mb-6 max-w-sm">
              Create a room to compete with friends, or join an existing room with an invite code.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setShowJoinModal(true)}>
                Join with code
              </Button>
              <Button onClick={() => setShowCreateModal(true)}>
                Create room
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            {mockRooms.map((room) => (
              <div
                key={room.id}
                onClick={() => handleRoomClick(room.id)}
                className="bg-card rounded-xl border border-border p-5 cursor-pointer hover:bg-card-hover transition-colors group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold group-hover:text-primary transition-colors truncate">
                        {room.name}
                      </h3>
                      {room.isOwner && (
                        <Crown className="w-4 h-4 text-primary flex-shrink-0" />
                      )}
                    </div>
                    {room.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {room.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground ml-4 flex-shrink-0">
                    <Users className="w-4 h-4" />
                    <span>{room.memberCount}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      <CreateRoomModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        onSubmit={handleCreateRoom}
      />
      <JoinRoomModal
        open={showJoinModal}
        onOpenChange={setShowJoinModal}
        onSubmit={handleJoinRoom}
      />
    </AppLayout>
  );
};

export default Rooms;
