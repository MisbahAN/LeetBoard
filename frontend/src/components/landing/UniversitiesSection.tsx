import "./UniversitiesSection.css";

const universities = [
  {
    name: "University of Alberta",
    logo: "/university-logos/ualberta.png",
  },
  {
    name: "University of Calgary",
    logo: "/university-logos/ucalgary.jpeg",
  },
  {
    name: "University of Waterloo",
    logo: "/university-logos/uwaterloo.webp",
  },
  {
    name: "University of Toronto",
    logo: "/university-logos/utoronto.png",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
  },
];

const UniversitiesSection = () => {
  return (
    <section className="py-20 px-4 bg-background-secondary">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-4">
          supported universities
        </h2>
        
        <div className="universities-grid mt-10">
          {universities.map((uni) => (
            <div key={uni.name} className="university-card">
              <img
                src={uni.logo}
                alt={uni.name}
                className="university-logo"
                loading="lazy"
              />
              <span className="university-name">{uni.name}</span>
            </div>
          ))}
        </div>
        
        <p className="text-muted-foreground text-sm mt-8">
          More universities will be added later.
        </p>
      </div>
    </section>
  );
};

export default UniversitiesSection;
