/**
 * Username Generator - Creates meaningful usernames like "DisruptiveFounder"
 * Corporate satire wrapped in self-serious startup aesthetics
 * Think: venture-backed productivity app that mocks monetizing attention
 */

const ADJECTIVES = [
  // Startup/VC Buzzwords
  'Disruptive', 'Innovative', 'Agile', 'Lean', 'Growth', 'Scalable', 'Strategic', 'Synergistic', 'Visionary', 'Revolutionary',
  'Transformative', 'Dynamic', 'Adaptive', 'Proactive', 'Responsive', 'Iterative', 'Nimble', 'Efficient', 'Effective', 'Impactful',
  'NextGen', 'Cutting-Edge', 'Leading', 'Pioneering', 'Trailblazing', 'Groundbreaking', 'Game-Changing', 'Paradigm-Shifting', 'Bleeding-Edge', 'Frontier',
  // Finance/Investment Terms
  'Bullish', 'Liquid', 'Leveraged', 'Diversified', 'Hedged', 'Compounded', 'Optimized', 'Arbitraged', 'Capitalized', 'Funded',
  'Vested', 'Diluted', 'Valued', 'Tokenized', 'Staked', 'Yielding', 'Premium', 'Blue-Chip', 'High-Yield', 'Low-Risk',
  // Business Metrics/KPIs
  'Viral', 'Trending', 'Exponential', 'Hockey-Stick', 'Compound', 'Recurring', 'Engaged', 'Retained', 'Converted', 'Activated',
  'Monetized', 'Freemium', 'Enterprise', 'B2B', 'B2C', 'SaaS', 'Platform', 'Ecosystem', 'Network-Effect', 'Sticky',
  // Silicon Valley Aesthetic
  'Validated', 'Pivoting', 'Bootstrapped', 'Seed-Stage', 'Series-A', 'Series-B', 'Pre-IPO', 'Post-Exit', 'Acquired', 'Merged',
  'Incubated', 'Accelerated', 'Demo-Day', 'Pitch-Deck', 'Term-Sheet', 'Cap-Table', 'Runway', 'Burn-Rate', 'Unit-Economics', 'Product-Market-Fit',
  // Tech Buzzwords
  'AI-Powered', 'ML-Driven', 'Blockchain-Enabled', 'Cloud-Native', 'Edge-Computing', 'Quantum-Ready', 'Neural', 'Deep-Learning', 'Algorithmic', 'Data-Driven',
  'Mobile-First', 'API-First', 'Headless', 'Serverless', 'Microservices', 'Containerized', 'DevOps', 'Full-Stack', 'Low-Code', 'No-Code',
  // Premium/Executive
  'Executive', 'Elite', 'Premium', 'Platinum', 'Diamond', 'Gold', 'Silver', 'Titanium', 'Chrome', 'Obsidian',
  'Prime', 'Supreme', 'Ultimate', 'Exclusive', 'Prestige', 'Distinguished', 'Renowned', 'Acclaimed', 'Celebrated', 'Esteemed',
  // Productivity/Hustle Culture
  'Hustling', 'Grinding', 'Crushing', 'Dominating', 'Winning', 'Achieving', 'Executing', 'Delivering', 'Shipping', 'Building',
  'Focused', 'Driven', 'Ambitious', 'Motivated', 'Determined', 'Relentless', 'Unstoppable', 'Tireless', 'Dedicated', 'Committed',
  // Modern Professional
  'Digital', 'Virtual', 'Remote', 'Hybrid', 'Async', 'Always-On', 'Connected', 'Networked', 'Integrated', 'Unified',
  'Streamlined', 'Automated', 'Smart', 'Intelligent', 'Cognitive', 'Predictive', 'Prescriptive', 'Proactive', 'Real-Time', 'Live',
];

const NOUNS = [
  // Startup/VC Roles
  'Founder', 'CoFounder', 'Entrepreneur', 'Intrapreneur', 'Builder', 'Maker', 'Creator', 'Innovator', 'Disruptor', 'Pioneer',
  'Visionary', 'Leader', 'Changemaker', 'Trailblazer', 'Pathfinder', 'Game-Changer', 'Risk-Taker', 'Mover', 'Shaker', 'Hustler',
  // Executive Titles
  'CEO', 'CTO', 'CFO', 'COO', 'CMO', 'CPO', 'CSO', 'CIO', 'CDO', 'CCO',
  'President', 'VP', 'Director', 'Executive', 'Manager', 'Lead', 'Head', 'Chief', 'Principal', 'Senior',
  // Finance/Investment
  'Investor', 'Angel', 'VC', 'Capitalist', 'Stakeholder', 'Shareholder', 'Partner', 'LP', 'GP', 'Syndicate',
  'Whale', 'Bull', 'Bear', 'Trader', 'Analyst', 'Strategist', 'Portfolio', 'Fund', 'Asset', 'Capital',
  'HODLer', 'Accumulator', 'Allocator', 'Diversifier', 'Optimizer', 'Maximizer', 'Arbitrageur', 'Speculator', 'Position', 'Hedge',
  // Business Functions
  'Growth', 'Sales', 'Marketing', 'Product', 'Engineering', 'Design', 'Operations', 'Strategy', 'Finance', 'Analytics',
  'Revenue', 'Retention', 'Acquisition', 'Conversion', 'Engagement', 'Activation', 'Monetization', 'Scaling', 'Optimization', 'Automation',
  // Startup Concepts
  'Unicorn', 'Decacorn', 'Startup', 'ScaleUp', 'Venture', 'Enterprise', 'Platform', 'Marketplace', 'Network', 'Ecosystem',
  'MVP', 'PMF', 'GTM', 'CAC', 'LTV', 'ARR', 'MRR', 'Churn', 'Runway', 'Burn',
  'Pivot', 'Exit', 'IPO', 'Acquisition', 'Merger', 'Round', 'Series', 'Seed', 'Pre-Seed', 'Angel-Round',
  // Tech/Product
  'Algorithm', 'API', 'Framework', 'Stack', 'Pipeline', 'Workflow', 'Interface', 'Dashboard', 'Portal', 'Gateway',
  'Cloud', 'Edge', 'Node', 'Cluster', 'Mesh', 'Grid', 'Network', 'Protocol', 'Layer', 'Service',
  'Bot', 'Agent', 'Engine', 'Core', 'Module', 'Component', 'System', 'Platform', 'Infrastructure', 'Architecture',
  // Business Buzzwords
  'Synergy', 'Leverage', 'Bandwidth', 'Throughput', 'Velocity', 'Cadence', 'Alignment', 'Execution', 'Deliverable', 'Milestone',
  'OKR', 'KPI', 'Metric', 'Benchmark', 'Target', 'Goal', 'Objective', 'Initiative', 'Project', 'Sprint',
  'Roadmap', 'Vision', 'Mission', 'Strategy', 'Tactic', 'Framework', 'Playbook', 'Blueprint', 'Model', 'Paradigm',
  // Consumer/User Terms
  'Consumer', 'User', 'Customer', 'Client', 'Member', 'Subscriber', 'Participant', 'Stakeholder', 'Champion', 'Advocate',
  'Early-Adopter', 'Power-User', 'Super-User', 'Beta-Tester', 'Ambassador', 'Influencer', 'Creator', 'Community', 'Network', 'Cohort',
  // Professional Archetypes
  'Consultant', 'Advisor', 'Mentor', 'Coach', 'Strategist', 'Specialist', 'Expert', 'Guru', 'Authority', 'Thought-Leader',
  'Analyst', 'Researcher', 'Scientist', 'Engineer', 'Architect', 'Designer', 'Developer', 'Builder', 'Operator', 'Practitioner',
  // Productivity/Output
  'Producer', 'Achiever', 'Performer', 'Executor', 'Implementer', 'Deployer', 'Shipper', 'Launcher', 'Releaser', 'Deliverer',
  'Optimizer', 'Streamliner', 'Automator', 'Enhancer', 'Improver', 'Refiner', 'Polisher', 'Perfecter', 'Maximizer', 'Amplifier',
  // Market Position
  'Leader', 'Challenger', 'Disruptor', 'Incumbent', 'Entrant', 'Player', 'Competitor', 'Contender', 'Participant', 'Mover',
  'First-Mover', 'Fast-Follower', 'Market-Leader', 'Category-Leader', 'Segment-Leader', 'Niche-Player', 'Vertical', 'Horizontal', 'Cross-Functional', 'Omnichannel',
];

/**
 * Generates a random meaningful username by combining an adjective, noun, and number
 * Example: "DisruptiveFounder420", "AgileInvestor777", "StrategicExecutive123"
 */
export function generateUsername(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const number = Math.floor(Math.random() * 900) + 100; // Random number between 100-999
  return `${adjective}${noun}${number}`;
}

/**
 * Total possible combinations: ADJECTIVES.length * NOUNS.length * 900
 * With 160 adjectives, 250 nouns, and 900 numbers = 36,000,000 possible unique usernames
 *
 * Examples of generated usernames:
 * - DisruptiveFounder420
 * - AgileUnicorn777
 * - LeveragedSynergy333
 * - Hockey-StickGrowth100
 * - Series-ACEO999
 * - Blockchain-EnabledVenture512
 * - Product-Market-FitOptimizer888
 */
