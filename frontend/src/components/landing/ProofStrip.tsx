import { SUPPORTED_UNIVERSITIES } from "@/config/universities";

const ProofStrip = () => {

  return (
    <section className="py-12 px-4 bg-background-secondary/50 border-y border-border/50">
      <div className="max-w-6xl mx-auto">
        {/* University Logos */}
        <div className="flex flex-wrap justify-center items-center gap-8">
          {SUPPORTED_UNIVERSITIES.map((uni) => (
            <div
              key={uni.name}
              className="grayscale opacity-50 hover:opacity-70 transition-opacity duration-200"
            >
              <img
                src={uni.logo}
                alt={uni.name}
                className="h-12 w-auto object-contain"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ProofStrip;
