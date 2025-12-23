import { GraduationCap } from "lucide-react";

const universities = [
  "University of Alberta",
  "University of Calgary",
  "University of Waterloo",
  "University of Toronto",
  "University of British Columbia",
  "York University",
  "Simon Fraser University",
  "University of Ottawa",
];

const UniversitiesSection = () => {
  return (
    <section className="py-20 px-4 bg-background-secondary">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-4">
          supported universities
        </h2>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-10">
          {universities.map((uni) => (
            <div
              key={uni}
              className="bg-card rounded-lg p-4 border border-border flex flex-col items-center justify-center text-center gap-2 hover-card-effect"
            >
              <GraduationCap className="w-5 h-5 text-primary" />
              <span className="text-sm">{uni}</span>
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
