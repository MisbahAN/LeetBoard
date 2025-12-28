const ProofStrip = () => {
  const universities = [
    { name: "University of Alberta", logo: "/university-logos/ualberta.png" },
    { name: "University of Calgary", logo: "/university-logos/ucalgary.jpeg" },
    { name: "University of Waterloo", logo: "/university-logos/uwaterloo.webp" },
    { name: "University of Toronto", logo: "/university-logos/utoronto.png" },
    { name: "University of British Columbia", logo: "/university-logos/ubc.png" },
  ];

  return (
    <section className="py-12 px-4 bg-background-secondary/50 border-y border-border/50">
      <div className="max-w-6xl mx-auto">
        {/* University Logos */}
        <div className="flex flex-wrap justify-center items-center gap-8">
          {universities.map((uni) => (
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
