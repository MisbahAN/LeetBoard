/**
 * Centralized configuration for supported universities
 * This is the single source of truth for university data across the application
 */

export interface University {
  name: string;
  logo: string;
  domain: string;
}

export const SUPPORTED_UNIVERSITIES: University[] = [
  {
    name: "University of Alberta",
    logo: "/university-logos/ualberta.png",
    domain: "ualberta.ca",
  },
  {
    name: "University of Calgary",
    logo: "/university-logos/ucalgary.jpeg",
    domain: "ucalgary.ca",
  },
  {
    name: "University of Waterloo",
    logo: "/university-logos/uwaterloo.webp",
    domain: "uwaterloo.ca",
  },
  {
    name: "University of Toronto",
    logo: "/university-logos/utoronto.png",
    domain: "mail.utoronto.ca",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
    domain: "ubc.ca",
  },
  {
    name: "Simon Fraser University",
    logo: "/university-logos/sfu.png",
    domain: "sfu.ca",
  },
  {
    name: "York University",
    logo: "/university-logos/yorku.png",
    domain: "yorku.ca",
  },
  {
    name: "University of Ottawa",
    logo: "/university-logos/uottawa.svg",
    domain: "uottawa.ca",
  },
  {
    name: "Ontario Tech University",
    logo: "/university-logos/ontariotechu.png",
    domain: "ontariotechu.ca",
  },
  {
    name: "Toronto Metropolitan University",
    logo: "/university-logos/tmu.png",
    domain: "torontomu.ca",
  },
  {
    name: "McGill University",
    logo: "/university-logos/mcgill.svg",
    domain: "mcgill.ca",
  },
  {
    name: "McMaster University",
    logo: "/university-logos/mcmaster.svg",
    domain: "mcmaster.ca",
  },
];

export const SUPPORTED_UNIVERSITY_DOMAINS = SUPPORTED_UNIVERSITIES.map(
  (uni) => uni.domain
);
