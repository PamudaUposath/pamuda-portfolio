// Open Source Contributions data
export interface OpenSourceContribution {
  id: string;
  projectName: string;
  organization: string;
  shortDescription: string; // Brief 1-2 line summary for cards
  description: string;
  role: string; // e.g., "Contributor", "Core Maintainer", "Documentation"
  contributions: string[]; // List of specific contributions
  tech: string[];
  githubUrl: string;
  websiteUrl?: string;
  stars?: number; // GitHub stars
  status: "active" | "completed"; // Current involvement status
  startDate: string; // Format: "Month YYYY"
  endDate?: string; // Format: "Month YYYY" or leave empty if active
}

export const openSourceContributions: OpenSourceContribution[] = [
  
  {
    id: "1",
    projectName: "AnimateItNow",
    organization: "GirlScript Summer of Code 2025",
    shortDescription: "Contributed an animated navbar title to an open-source animation library during GSSoC 2025.",
    description: "Open source animation library. Contributed a merged UI feature during GirlScript Summer of Code 2025.",
    role: "Contributor",
    contributions: [
      "1 Pull Request successfully merged (#935)",
      "Added a bouncy animation to the navbar title",
      "Adjusted the logo sizing in the navbar",
    ],
    tech: ["JavaScript", "CSS", "HTML", "Animations"],
    githubUrl: "https://github.com/AnujShrivastava01/AnimateItNow",
    websiteUrl: "https://animate-it-now.netlify.app/",
    status: "completed",
    startDate: "Jul 2025",
    endDate: "Oct 2025",
  },
  {
    id: "2",
    projectName: "OpenChoreo",
    organization: "WSO2 Hacktoberfest 2025",
    shortDescription: "Contributed to WSO2's open-source internal developer platform during Hacktoberfest 2025.",
    description: "OpenChoreo is an open-source internal developer platform (IDP) by WSO2. I contributed to this project during Hacktoberfest 2025, the global open source contribution initiative. The platform helps developers streamline their development workflows, manage deployments, and improve developer productivity. Built with Go and licensed under Apache License 2.0, it represents enterprise-grade open-source development practices.",
    role: "Contributor",
    contributions: [
      "1 Pull Request successfully merged (#518)",
      "Standardised controller file naming across 9 controllers and their tests",
      "Preserved Git file history with no functional code changes",
      "Participated in Hacktoberfest 2025 global initiative",
    ],
    tech: ["Go", "IDP", "DevOps", "WSO2", "Open Source"],
    githubUrl: "https://github.com/openchoreo/openchoreo",
    status: "completed",
    startDate: "Oct 2025",
    endDate: "Oct 2025",
  },
  {
    id: "3",
    projectName: "AWS Community World",
    organization: "AWS Community",
    shortDescription: "Open-source interactive 3D geospatial visualisation of global AWS user groups and cloud clubs.",
    description: "An open-source interactive 3D geospatial visualisation platform mapping AWS user groups, student builder groups, and community hubs across the globe, built with Three.js, globe.gl, MapLibre, and D3 geo utilities. I contributed the Sri Lanka view and map data corrections.",
    role: "Contributor",
    contributions: [
      "1 Pull Request successfully merged (#2)",
      "Added a dedicated Sri Lanka 3D view with terrain, buildings, and shareable routing",
      "Fixed map markers to use each community's exact coordinates",
      "Corrected Sri Lankan group names and locations and added a new user group",
    ],
    tech: ["React", "Vite", "Tailwind CSS", "Three.js", "globe.gl", "MapLibre", "D3", "Open Source"],
    githubUrl: "https://github.com/Jagatees/aws-community-world",
    websiteUrl: "https://awsglobe.com/",
    status: "active",
    startDate: "Jul 2026",
    endDate: "Present",
  },
  // {
  //   id: "3",
  //   projectName: "ResQ",
  //   organization: "Disaster Response SL",
  //   shortDescription: "Open-source disaster response platform for Sri Lanka's November 2025 crisis with real-time coordination.",
  //   description: "ResQ is an open-source disaster response platform that I contributed to during the November 2025 disaster in Sri Lanka. The platform facilitates emergency coordination, resource allocation, and real-time communication during disaster situations. Built with TypeScript and licensed under Apache 2.0, it demonstrates the power of open-source collaboration in crisis management.",
  //   role: "Contributor",
  //   contributions: [
  //     "Contributed to disaster response platform development",
  //     "Implemented real-time communication features",
  //     "Helped coordinate emergency response efforts",
  //     "Participated in crisis management solution",
  //   ],
  //   tech: ["TypeScript", "Disaster Response", "Real-time Communication", "Open Source"],
  //   githubUrl: "https://github.com/disaster-response-sl/resq",
  //   websiteUrl: "https://github.com/disaster-response-sl/resq",
  //   status: "completed",
  //   startDate: "Nov 2025",
  // },
];
