// Keep aliases narrow. Related skills (e.g. SQL and MySQL) remain distinct.
const catalog = [
  "C++|cpp", "C#|c sharp", "Java", "JavaScript|js", "TypeScript|ts",
  "Python", "Kotlin", "Swift", "Golang", "Rust", "PHP", "Ruby", "Dart",
  "React|react.js|reactjs", "Next.js|nextjs", "Vue|vue.js", "Angular",
  "HTML|html5", "CSS|css3", "Tailwind CSS|tailwind", "Flutter",
  "Node.js|nodejs", "Express.js|expressjs", "Django", "Flask", "FastAPI",
  "Spring Boot", "REST APIs|rest api|restful api|restful apis",
  "GraphQL", "SQL", "PostgreSQL|postgres", "MySQL", "SQLite", "MongoDB",
  "Redis", "Supabase", "Firebase", "Git", "GitHub", "Linux", "Docker",
  "Kubernetes|k8s", "AWS|amazon web services", "Azure", "GCP|google cloud",
  "CI/CD", "Jest", "JUnit", "Unit testing|unit tests", "Playwright",
  "Data structures", "Algorithms", "DSA|data structures and algorithms",
  "OOP|object oriented programming|object-oriented programming",
  "DBMS|database management systems", "Operating systems", "Computer networks",
  "Machine learning|ml", "Pandas", "NumPy", "TensorFlow", "PyTorch",
].map(entry => {
  const aliases = entry.split("|");
  const pattern = aliases.map(a => a.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replaceAll(" ", "\\s+")).join("|");
  return { name: aliases[0], re: new RegExp("(?<![.\\w+#])(?:" + pattern + ")(?![\\w+#])", "i") };
});

function skills(text: string) {
  const found = new Set(catalog.filter(s => s.re.test(text)).map(s => s.name));
  if (found.delete("DSA")) {
    found.add("Data structures");
    found.add("Algorithms");
  }
  return found;
}

export function compareSkills(job: string, resume: string) {
  const requested = [...skills(job)].sort();
  const listed = skills(resume);
  return {
    total: requested.length,
    matches: requested.filter(skill => listed.has(skill)),
    missing: requested.filter(skill => !listed.has(skill)),
  };
}
