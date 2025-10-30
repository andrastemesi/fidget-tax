/**
 * Username Generator - Creates meaningful usernames like "DisruptiveFounder"
 * Corporate satire wrapped in self-serious startup aesthetics
 * Think: venture-backed productivity app that mocks monetizing attention
 */

const ADJECTIVES = [
  // Startup/VC Buzzwords (max 10 chars)
  'Disruptive', 'Innovative', 'Agile', 'Lean', 'Growth', 'Scalable', 'Strategic', 'Visionary', 'Dynamic', 'Adaptive',
  'Proactive', 'Responsive', 'Iterative', 'Nimble', 'Efficient', 'Effective', 'Impactful', 'NextGen', 'Leading', 'Pioneering', 'Frontier',
  // Finance/Investment Terms (max 10 chars)
  'Bullish', 'Liquid', 'Leveraged', 'Hedged', 'Compounded', 'Optimized', 'Arbitraged', 'Funded', 'Vested', 'Diluted',
  'Valued', 'Tokenized', 'Staked', 'Yielding', 'Premium', 'Blue-Chip', 'High-Yield', 'Low-Risk',
  // Business Metrics/KPIs (max 10 chars)
  'Viral', 'Trending', 'Exponential', 'Compound', 'Recurring', 'Engaged', 'Retained', 'Converted', 'Activated', 'Monetized',
  'Freemium', 'Enterprise', 'B2B', 'B2C', 'SaaS', 'Platform', 'Ecosystem', 'Sticky',
  // Silicon Valley Aesthetic (max 10 chars)
  'Validated', 'Pivoting', 'Seed-Stage', 'Series-A', 'Series-B', 'Pre-IPO', 'Post-Exit', 'Acquired', 'Merged', 'Incubated',
  'Accelerated', 'Demo-Day', 'Pitch-Deck', 'Term-Sheet', 'Cap-Table', 'Runway', 'Burn-Rate',
  // Tech Buzzwords (max 10 chars)
  'AI-Powered', 'ML-Driven', 'Neural', 'Algorithmic', 'Mobile-First', 'API-First', 'Headless', 'Serverless',
  'DevOps', 'Full-Stack', 'Low-Code', 'No-Code',
  // Premium/Executive (max 10 chars)
  'Executive', 'Elite', 'Premium', 'Platinum', 'Diamond', 'Gold', 'Silver', 'Titanium', 'Chrome', 'Obsidian',
  'Prime', 'Supreme', 'Ultimate', 'Exclusive', 'Prestige', 'Renowned', 'Acclaimed', 'Celebrated', 'Esteemed',
  // Productivity/Hustle Culture (max 10 chars)
  'Hustling', 'Grinding', 'Crushing', 'Dominating', 'Winning', 'Achieving', 'Executing', 'Delivering', 'Shipping',
  'Building', 'Focused', 'Driven', 'Ambitious', 'Motivated', 'Determined', 'Relentless', 'Tireless', 'Dedicated', 'Committed',
  // Modern Professional (max 10 chars)
  'Digital', 'Virtual', 'Remote', 'Hybrid', 'Async', 'Always-On', 'Connected', 'Networked', 'Integrated', 'Unified',
  'Streamlined', 'Automated', 'Smart', 'Intelligent', 'Cognitive', 'Predictive', 'Proactive', 'Real-Time', 'Live',
];

const NOUNS = [
  // Startup/VC Roles (max 10 chars)
  'Founder', 'CoFounder', 'Builder', 'Maker', 'Creator', 'Innovator', 'Disruptor', 'Pioneer',
  'Visionary', 'Leader', 'Pathfinder', 'Risk-Taker', 'Mover', 'Shaker', 'Hustler',
  // Executive Titles (max 10 chars)
  'CEO', 'CTO', 'CFO', 'COO', 'CMO', 'CPO', 'CSO', 'CIO', 'CDO', 'CCO',
  'President', 'VP', 'Director', 'Executive', 'Manager', 'Lead', 'Head', 'Chief', 'Principal', 'Senior',
  // Finance/Investment (max 10 chars)
  'Investor', 'Angel', 'VC', 'Capitalist', 'Shareholder', 'Partner', 'LP', 'GP', 'Syndicate',
  'Whale', 'Bull', 'Bear', 'Trader', 'Analyst', 'Strategist', 'Portfolio', 'Fund', 'Asset', 'Capital',
  'HODLer', 'Accumulator', 'Allocator', 'Optimizer', 'Maximizer', 'Speculator', 'Position', 'Hedge',
  // Business Functions (max 10 chars)
  'Growth', 'Sales', 'Marketing', 'Product', 'Design', 'Operations', 'Strategy', 'Finance', 'Analytics',
  'Revenue', 'Retention', 'Conversion', 'Engagement', 'Activation', 'Scaling',
  // Startup Concepts (max 10 chars)
  'Unicorn', 'Decacorn', 'Startup', 'ScaleUp', 'Venture', 'Enterprise', 'Platform', 'Network', 'Ecosystem',
  'MVP', 'PMF', 'GTM', 'CAC', 'LTV', 'ARR', 'MRR', 'Churn', 'Runway', 'Burn',
  'Pivot', 'Exit', 'IPO', 'Merger', 'Round', 'Series', 'Seed', 'Pre-Seed',
  // Tech/Product (max 10 chars)
  'Algorithm', 'API', 'Framework', 'Stack', 'Pipeline', 'Workflow', 'Interface', 'Dashboard', 'Portal', 'Gateway',
  'Cloud', 'Edge', 'Node', 'Cluster', 'Mesh', 'Grid', 'Network', 'Protocol', 'Layer', 'Service',
  'Bot', 'Agent', 'Engine', 'Core', 'Module', 'Component', 'System', 'Platform',
  // Business Buzzwords (max 10 chars)
  'Synergy', 'Leverage', 'Bandwidth', 'Throughput', 'Velocity', 'Cadence', 'Alignment', 'Execution', 'Milestone',
  'OKR', 'KPI', 'Metric', 'Benchmark', 'Target', 'Goal', 'Objective', 'Initiative', 'Project', 'Sprint',
  'Roadmap', 'Vision', 'Mission', 'Strategy', 'Tactic', 'Framework', 'Playbook', 'Blueprint', 'Model', 'Paradigm',
  // Consumer/User Terms (max 10 chars)
  'Consumer', 'User', 'Customer', 'Client', 'Member', 'Subscriber', 'Champion', 'Advocate',
  'Power-User', 'Super-User', 'Ambassador', 'Influencer', 'Creator', 'Community', 'Network', 'Cohort',
  // Professional Archetypes (max 10 chars)
  'Consultant', 'Advisor', 'Mentor', 'Coach', 'Strategist', 'Specialist', 'Expert', 'Guru', 'Authority',
  'Analyst', 'Researcher', 'Scientist', 'Engineer', 'Architect', 'Designer', 'Developer', 'Builder', 'Operator',
  // Productivity/Output (max 10 chars)
  'Producer', 'Achiever', 'Performer', 'Executor', 'Deployer', 'Shipper', 'Launcher', 'Releaser', 'Deliverer',
  'Optimizer', 'Automator', 'Enhancer', 'Improver', 'Refiner', 'Polisher', 'Perfecter', 'Maximizer', 'Amplifier',
  // Market Position (max 10 chars)
  'Leader', 'Challenger', 'Disruptor', 'Incumbent', 'Entrant', 'Player', 'Competitor', 'Contender', 'Mover',
  'First-Mover', 'Vertical', 'Horizontal',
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
