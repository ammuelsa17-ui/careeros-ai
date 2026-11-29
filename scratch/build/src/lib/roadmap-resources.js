"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SKILL_PREREQUISITES = void 0;
exports.getVerifiedResourcesForSkill = getVerifiedResourcesForSkill;
var VERIFIED_SKILL_RESOURCES = {
    typescript: [
        {
            title: "TypeScript Handbook",
            url: "https://www.typescriptlang.org/docs/handbook/intro.html",
            provider: "TypeScript Official",
        },
    ],
    javascript: [
        {
            title: "MDN JavaScript Guide",
            url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
            provider: "MDN Web Docs",
        },
    ],
    react: [
        {
            title: "React Official Learn Guide",
            url: "https://react.dev/learn",
            provider: "React Official",
        },
    ],
    "next.js": [
        {
            title: "Next.js App Router Documentation",
            url: "https://nextjs.org/docs",
            provider: "Vercel / Next.js",
        },
    ],
    sql: [
        {
            title: "PostgreSQL SQL Tutorial",
            url: "https://www.postgresql.org/docs/current/tutorial.html",
            provider: "PostgreSQL Official",
        },
    ],
    postgresql: [
        {
            title: "PostgreSQL Documentation",
            url: "https://www.postgresql.org/docs/current/index.html",
            provider: "PostgreSQL Official",
        },
    ],
    git: [
        {
            title: "Pro Git Book",
            url: "https://git-scm.com/book/en/v2",
            provider: "Git Official",
        },
    ],
    "node.js": [
        {
            title: "Node.js Learn Guides",
            url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
            provider: "Node.js Official",
        },
    ],
    "rest apis": [
        {
            title: "MDN HTTP Overview",
            url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview",
            provider: "MDN Web Docs",
        },
    ],
    "tailwind css": [
        {
            title: "Tailwind CSS Documentation",
            url: "https://tailwindcss.com/docs",
            provider: "Tailwind Labs",
        },
    ],
    html: [
        {
            title: "MDN HTML Guide",
            url: "https://developer.mozilla.org/en-US/docs/Learn/HTML",
            provider: "MDN Web Docs",
        },
    ],
    css: [
        {
            title: "MDN CSS Layout Guide",
            url: "https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout",
            provider: "MDN Web Docs",
        },
    ],
    accessibility: [
        {
            title: "W3C WAI Accessibility Fundamentals",
            url: "https://www.w3.org/WAI/fundamentals/accessibility-intro/",
            provider: "W3C WAI",
        },
    ],
    python: [
        {
            title: "Official Python Tutorial",
            url: "https://docs.python.org/3/tutorial/",
            provider: "Python.org",
        },
    ],
    "machine learning": [
        {
            title: "Scikit-learn User Guide",
            url: "https://scikit-learn.org/stable/user_guide.html",
            provider: "Scikit-learn",
        },
    ],
    pytorch: [
        {
            title: "PyTorch Official Tutorials",
            url: "https://pytorch.org/tutorials/",
            provider: "PyTorch",
        },
    ],
    statistics: [
        {
            title: "Khan Academy Statistics & Probability",
            url: "https://www.khanacademy.org/math/statistics-probability",
            provider: "Khan Academy",
        },
    ],
    pandas: [
        {
            title: "Pandas 10 Minutes Guide",
            url: "https://pandas.pydata.org/docs/user_guide/10min.html",
            provider: "Pandas Official",
        },
    ],
    "data visualization": [
        {
            title: "Matplotlib Tutorials",
            url: "https://matplotlib.org/stable/tutorials/index.html",
            provider: "Matplotlib",
        },
    ],
    "data analysis": [
        {
            title: "Kaggle Learn Data Courses",
            url: "https://www.kaggle.com/learn",
            provider: "Kaggle",
        },
    ],
    excel: [
        {
            title: "Microsoft Excel Help & Learning",
            url: "https://support.microsoft.com/en-us/excel",
            provider: "Microsoft",
        },
    ],
    linux: [
        {
            title: "The Linux Command Line",
            url: "https://linuxcommand.org/",
            provider: "LinuxCommand.org",
        },
    ],
    docker: [
        {
            title: "Docker Get Started Guide",
            url: "https://docs.docker.com/get-started/",
            provider: "Docker Official",
        },
    ],
    "ci/cd": [
        {
            title: "GitHub Actions Documentation",
            url: "https://docs.github.com/en/actions",
            provider: "GitHub Docs",
        },
    ],
    aws: [
        {
            title: "AWS Getting Started Resource Center",
            url: "https://aws.amazon.com/getting-started/",
            provider: "AWS Official",
        },
    ],
    networking: [
        {
            title: "Cloudflare Learning Center",
            url: "https://www.cloudflare.com/learning/",
            provider: "Cloudflare",
        },
    ],
    "security fundamentals": [
        {
            title: "OWASP Top Ten",
            url: "https://owasp.org/www-project-top-ten/",
            provider: "OWASP",
        },
    ],
    "threat analysis": [
        {
            title: "OWASP Threat Modeling",
            url: "https://owasp.org/www-community/Threat_Modeling",
            provider: "OWASP",
        },
    ],
    "product strategy": [
        {
            title: "Atlassian Product Management Guide",
            url: "https://www.atlassian.com/agile/product-management",
            provider: "Atlassian",
        },
    ],
    "user research": [
        {
            title: "Nielsen Norman Group UX Research",
            url: "https://www.nngroup.com/articles/which-ux-research-methods/",
            provider: "NN/g",
        },
    ],
    roadmapping: [
        {
            title: "Atlassian Product Roadmaps Guide",
            url: "https://www.atlassian.com/agile/product-management/product-roadmaps",
            provider: "Atlassian",
        },
    ],
    figma: [
        {
            title: "Figma Help Center",
            url: "https://help.figma.com/hc/en-us",
            provider: "Figma Official",
        },
    ],
    "ux design": [
        {
            title: "Google Material Design Foundations",
            url: "https://m3.material.io/foundations",
            provider: "Material Design",
        },
    ],
    communication: [
        {
            title: "Google Technical Writing Courses",
            url: "https://developers.google.com/tech-writing",
            provider: "Google Developers",
        },
    ],
};
var FALLBACK_RESOURCE = {
    title: "MDN Web Docs Learning Area",
    url: "https://developer.mozilla.org/en-US/docs/Learn",
    provider: "MDN Web Docs",
};
function getVerifiedResourcesForSkill(skill) {
    var _a;
    var key = skill.trim().toLowerCase();
    return (_a = VERIFIED_SKILL_RESOURCES[key]) !== null && _a !== void 0 ? _a : [FALLBACK_RESOURCE];
}
exports.SKILL_PREREQUISITES = {
    TypeScript: ["JavaScript"],
    React: ["JavaScript", "HTML", "CSS"],
    "Next.js": ["React", "TypeScript"],
    PostgreSQL: ["SQL"],
    Pandas: ["Python"],
    "Machine Learning": ["Python", "Statistics"],
    PyTorch: ["Python", "Machine Learning"],
    Docker: ["Linux"],
    "CI/CD": ["Git"],
    "Threat Analysis": ["Security Fundamentals", "Networking"],
};
