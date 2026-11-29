import type { LearningRoadmapRecord } from "@/services/db/roadmaps";

export interface RoadmapMilestoneProgressItem {
  milestoneKey: string;
  title: string;
  skill: string;
  weekNumber: number;
  estimatedHours: number;
}

export interface DeterministicRoadmapProgress {
  completedMilestones: RoadmapMilestoneProgressItem[];
  pendingMilestones: RoadmapMilestoneProgressItem[];
  milestonesCompleted: string[];
  totalMilestones: number;
  completedCount: number;
  completionPercentage: number;
}

export function calculateRoadmapProgress(
  roadmap: Pick<LearningRoadmapRecord, "roadmapData" | "completedMilestoneKeys"> | null
): DeterministicRoadmapProgress {
  if (!roadmap) {
    return {
      completedMilestones: [],
      pendingMilestones: [],
      milestonesCompleted: [],
      totalMilestones: 0,
      completedCount: 0,
      completionPercentage: 0,
    };
  }

  const completedSet = new Set(roadmap.completedMilestoneKeys ?? []);
  const completedMilestones: RoadmapMilestoneProgressItem[] = [];
  const pendingMilestones: RoadmapMilestoneProgressItem[] = [];

  for (const phase of roadmap.roadmapData.phases ?? []) {
    for (const milestone of phase.milestones ?? []) {
      const item: RoadmapMilestoneProgressItem = {
        milestoneKey: milestone.milestoneKey,
        title: milestone.title,
        skill: milestone.skill,
        weekNumber: milestone.weekNumber,
        estimatedHours: milestone.estimatedHours,
      };
      if (completedSet.has(milestone.milestoneKey)) {
        completedMilestones.push(item);
      } else {
        pendingMilestones.push(item);
      }
    }
  }

  const totalMilestones = completedMilestones.length + pendingMilestones.length;
  const completedCount = completedMilestones.length;
  const completionPercentage =
    totalMilestones > 0 ? Math.round((completedCount / totalMilestones) * 100) : 0;

  return {
    completedMilestones,
    pendingMilestones,
    milestonesCompleted: completedMilestones.map((m) => `${m.title} (${m.skill})`),
    totalMilestones,
    completedCount,
    completionPercentage,
  };
}
