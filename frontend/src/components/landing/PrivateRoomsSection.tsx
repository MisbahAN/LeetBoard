import RoomsPreview from "@/components/rooms/RoomsPreview";

const PrivateRoomsSection = () => {
  return (
    <section id="private-rooms" className="h-screen py-20 px-4 bg-background-secondary flex items-center">
      <RoomsPreview />
    </section>
  );
};

export default PrivateRoomsSection;
