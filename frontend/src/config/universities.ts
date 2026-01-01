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
    domain: "utoronto.ca",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
    domain: "ubc.ca",
  },
];

export const SUPPORTED_UNIVERSITY_DOMAINS = SUPPORTED_UNIVERSITIES.map(
  (uni) => uni.domain
);
