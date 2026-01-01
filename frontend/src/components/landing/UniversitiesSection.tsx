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
    <section className="py-24 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">verified students only</h2>
          <p className="text-muted-foreground text-lg">
            Your university email gets you in. Everyone else stays out.
          </p>
        </div>

        {/* Universities Grid - Horizontal Logo + Name */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
          {universities.map((uni) => (
            <div
              key={uni.name}
              className="flex items-center gap-4 p-4 rounded-xl border border-border/40 bg-card/30 hover:bg-card/50 hover:border-border/60 transition-all"
            >
              {/* Logo */}
              <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white/5 flex items-center justify-center">
                <img
                  src={uni.logo}
                  alt=""
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
              </div>

              {/* Name */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground leading-tight">
                  {uni.name}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center space-y-4">
          <button className="px-6 py-2.5 rounded-full border border-border/40 bg-background/40 hover:bg-background/60 hover:border-border/60 text-sm font-medium transition-all">
            Request your university
          </button>
          <p className="text-xs text-muted-foreground">
            New universities added based on demand
          </p>
        </div>
      </div>
    </section>
  );
};

export default UniversitiesSection;
