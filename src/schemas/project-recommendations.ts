export const PROJECT_RECOMMENDATIONS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    projects: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          projectTitle: { type: 'STRING' },
          description: { type: 'STRING' },
          estimatedHours: { type: 'INTEGER' },
          relevanceScore: { type: 'INTEGER' }
        },
        required: ['projectTitle', 'description', 'estimatedHours', 'relevanceScore']
      }
    }
  },
  required: ['projects']
} as const;
