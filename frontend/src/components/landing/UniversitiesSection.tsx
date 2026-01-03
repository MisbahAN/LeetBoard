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
  {
    name: "Simon Fraser University",
    logo: "/university-logos/sfu.png",
  },
  {
    name: "York University",
    logo: "/university-logos/yorku.png",
  },
  {
    name: "University of Ottawa",
    logo: "/university-logos/uottawa.png",
  },
  {
    name: "Ontario Tech University",
    logo: "/university-logos/ontariotechu.png",
  },
  {
    name: "Toronto Metropolitan University",
    logo: "/university-logos/tmu.png",
  },
  {
    name: "McGill University",
    logo: "/university-logos/mcgill.png",
  },
  {
    name: "McMaster University",
    logo: "/university-logos/mcmaster.png",
  },
];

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

        <div className="universities-grid">
          {universities.map((uni) => (
            <div key={uni.name} className="university-card">
              <div className="university-card-inner">
                <div className="university-logo-container">
                  <img
                    src={uni.logo}
                    alt={`${uni.name} logo`}
                    className="university-logo"
                    loading="lazy"
                  />
                </div>
                <h3 className="university-name">{uni.name}</h3>
              </div>
            </div>
          ))}
        </div>

        <div className="universities-cta-wrapper">
          <button className="university-cta-button">
            Request your university
          </button>
        </div>

        <p className="universities-footer">
          New universities added based on demand
        </p>
      </div>
    </section>
  );
};

export default UniversitiesSection;
