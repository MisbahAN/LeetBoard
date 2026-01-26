import "./UniversitiesSection.css";
import { SUPPORTED_UNIVERSITIES } from "@/config/universities";

const UniversitiesSection = () => {
  return (
    <section className="universities-section">
      <div className="universities-container">
        <div className="universities-header">
          <h2 className="universities-title">verified students only</h2>
          <p className="universities-subtitle">
            Your university email gets you in. Everyone else stays out.
          </p>
        </div>

        <div className="max-w-3xl mx-auto mt-12">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {SUPPORTED_UNIVERSITIES.map((uni) => (
              <div
                key={uni.name}
                className="rounded-lg border border-white/10 bg-white/5 backdrop-blur-sm p-4 flex flex-col items-center text-center gap-3 hover:bg-white/10 hover:border-primary/30 transition-all duration-300"
              >
                <div className="w-10 h-10 rounded-md overflow-hidden flex items-center justify-center bg-white/5">
                  <img
                    src={uni.logo}
                    alt={`${uni.name} logo`}
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>
                <p className="text-xs md:text-sm font-medium text-white/90 line-clamp-2">
                  {uni.name}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="universities-footer">
          New universities added based on demand
        </p>
      </div>
    </section>
  );
};

export default UniversitiesSection;
