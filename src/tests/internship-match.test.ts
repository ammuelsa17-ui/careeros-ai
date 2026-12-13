import assert from "node:assert/strict";
import { compareSkills } from "../lib/internship-match";

assert.deepEqual(compareSkills("Java, SQL, Git", "JavaScript, MySQL, GitHub").matches, []);
assert.deepEqual(compareSkills("CPP, C++, C#, react.js", "c++ C# React"), {
  total: 3, matches: ["C#", "C++", "React"], missing: [],
});
assert.equal(compareSkills("DSA", "Data structures and algorithms").matches.length, 2);
assert.deepEqual(compareSkills("Python and AWS", "python").missing, ["AWS"]);
assert.equal(compareSkills("Strong communicator", "Java").total, 0);
assert.equal(compareSkills("", "").total, 0);
