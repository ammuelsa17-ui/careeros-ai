export interface CareerPathDefinition {
  id: string;
  title: string;
  category: string;
  summary: string;
  coreSkills: string[];
  secondarySkills: string[];
  interestTags: string[];
  typicalTimeline: string;
}

export const CAREER_PATHS: CareerPathDefinition[] = [
  {
    id: "full-stack-engineer",
    title: "Full-Stack Software Engineer",
    category: "Software Engineering",
    summary:
      "Build end-to-end web applications across frontend interfaces, backend APIs, and relational databases.",
    coreSkills: ["TypeScript", "JavaScript", "React", "Next.js", "SQL", "Git"],
    secondarySkills: ["Node.js", "REST APIs", "Tailwind CSS", "Testing", "Docker"],
    interestTags: [
      "Software Engineering",
      "Web Development",
      "Product Engineering",
      "System Design",
    ],
    typicalTimeline: "3–6 months",
  },
  {
    id: "frontend-engineer",
    title: "Frontend Engineer",
    category: "Software Engineering",
    summary:
      "Craft accessible, responsive, and high-performance user interfaces using modern web frameworks.",
    coreSkills: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Accessibility"],
    secondarySkills: ["Next.js", "Tailwind CSS", "Testing", "Figma", "Performance"],
    interestTags: [
      "Web Development",
      "UI Engineering",
      "UX Design",
      "Software Engineering",
    ],
    typicalTimeline: "3–6 months",
  },
  {
    id: "backend-engineer",
    title: "Backend & API Engineer",
    category: "Software Engineering",
    summary:
      "Design scalable server-side services, data models, authentication flows, and distributed APIs.",
    coreSkills: ["Node.js", "Python", "SQL", "PostgreSQL", "REST APIs", "Git"],
    secondarySkills: ["TypeScript", "Docker", "Redis", "System Design", "Testing"],
    interestTags: [
      "Software Engineering",
      "Backend Systems",
      "Databases",
      "Cloud & DevOps",
    ],
    typicalTimeline: "3–6 months",
  },
  {
    id: "ai-ml-engineer",
    title: "AI / Machine Learning Engineer",
    category: "Artificial Intelligence",
    summary:
      "Develop, evaluate, and deploy machine learning models and LLM-powered applications in production.",
    coreSkills: ["Python", "Machine Learning", "PyTorch", "SQL", "Statistics", "APIs"],
    secondarySkills: ["Prompt Engineering", "Docker", "Vector Databases", "FastAPI", "Git"],
    interestTags: [
      "AI & Machine Learning",
      "Generative AI",
      "Data Science",
      "Software Engineering",
    ],
    typicalTimeline: "6–12 months",
  },
  {
    id: "data-scientist",
    title: "Data Scientist",
    category: "Data & Analytics",
    summary:
      "Extract insights from complex datasets using statistical modeling, experimentation, and predictive analytics.",
    coreSkills: ["Python", "SQL", "Statistics", "Pandas", "Machine Learning", "Data Visualization"],
    secondarySkills: ["Scikit-learn", "A/B Testing", "Jupyter", "R", "Communication"],
    interestTags: [
      "Data Science",
      "AI & Machine Learning",
      "Research",
      "Analytics",
    ],
    typicalTimeline: "6–12 months",
  },
  {
    id: "data-analyst",
    title: "Data & Product Analyst",
    category: "Data & Analytics",
    summary:
      "Translate product and business metrics into actionable dashboards, cohort analyses, and decisions.",
    coreSkills: ["SQL", "Excel", "Data Analysis", "Data Visualization", "Communication", "Statistics"],
    secondarySkills: ["Python", "Tableau", "Power BI", "A/B Testing", "Product Metrics"],
    interestTags: [
      "Data Science",
      "Analytics",
      "Product Management",
      "Business Strategy",
    ],
    typicalTimeline: "Within 3 months",
  },
  {
    id: "cloud-devops-engineer",
    title: "Cloud & DevOps Engineer",
    category: "Infrastructure",
    summary:
      "Automate CI/CD pipelines, container orchestration, cloud infrastructure, and production reliability.",
    coreSkills: ["Linux", "Docker", "CI/CD", "AWS", "Git", "Networking"],
    secondarySkills: ["Kubernetes", "Terraform", "Python", "Bash", "Monitoring"],
    interestTags: [
      "Cloud & DevOps",
      "Infrastructure",
      "Backend Systems",
      "Security",
    ],
    typicalTimeline: "6–12 months",
  },
  {
    id: "cybersecurity-analyst",
    title: "Cybersecurity Analyst",
    category: "Security",
    summary:
      "Protect applications and networks through threat analysis, vulnerability assessment, and secure architecture.",
    coreSkills: ["Networking", "Linux", "Security Fundamentals", "Threat Analysis", "SQL", "Python"],
    secondarySkills: ["OWASP", "IAM", "SIEM", "Cloud Security", "Incident Response"],
    interestTags: [
      "Cybersecurity",
      "Networking",
      "Cloud & DevOps",
      "Risk Analysis",
    ],
    typicalTimeline: "6–12 months",
  },
  {
    id: "product-manager",
    title: "Technical Product Manager",
    category: "Product",
    summary:
      "Define product strategy, prioritize user problems, and align engineering and design teams around outcomes.",
    coreSkills: ["Product Strategy", "User Research", "Communication", "Data Analysis", "Roadmapping", "SQL"],
    secondarySkills: ["Wireframing", "A/B Testing", "Agile", "APIs", "Technical Writing"],
    interestTags: [
      "Product Management",
      "UX Design",
      "Business Strategy",
      "Analytics",
    ],
    typicalTimeline: "3–6 months",
  },
  {
    id: "ui-ux-engineer",
    title: "Product & UX Engineer",
    category: "Design & Engineering",
    summary:
      "Bridge user-centered design systems and interactive frontend implementation for cohesive digital products.",
    coreSkills: ["Figma", "UX Design", "HTML", "CSS", "Accessibility", "React"],
    secondarySkills: ["TypeScript", "User Research", "Design Systems", "Prototyping", "Tailwind CSS"],
    interestTags: [
      "UX Design",
      "UI Engineering",
      "Web Development",
      "Product Management",
    ],
    typicalTimeline: "3–6 months",
  },
];

export function getCareerPathById(id: string): CareerPathDefinition | undefined {
  return CAREER_PATHS.find((path) => path.id === id);
}
