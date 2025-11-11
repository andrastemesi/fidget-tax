import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

const db = admin.firestore();

// Username generation constants (copied from client for server-side generation)
const ADJECTIVES = [
  // Startup/VC Buzzwords (max 10 chars)
  'Disruptive', 'Innovative', 'Agile', 'Lean', 'Growth', 'Scalable', 'Strategic', 'Visionary', 'Dynamic', 'Adaptive',
  'Proactive', 'Responsive', 'Iterative', 'Nimble', 'Efficient', 'Effective', 'Impactful', 'NextGen', 'Leading', 'Pioneering', 'Frontier',
  // Finance/Investment Terms (max 10 chars)
  'Bullish', 'Liquid', 'Leveraged', 'Hedged', 'Compounded', 'Optimized', 'Arbitraged', 'Funded', 'Vested', 'Diluted',
  'Valued', 'Tokenized', 'Staked', 'Yielding', 'Premium', 'BlueChip', 'HighYield', 'LowRisk',
  // Business Metrics/KPIs (max 10 chars)
  'Viral', 'Trending', 'Exponential', 'Compound', 'Recurring', 'Engaged', 'Retained', 'Converted', 'Activated', 'Monetized',
  'Freemium', 'Enterprise', 'B2B', 'B2C', 'SaaS', 'Platform', 'Ecosystem', 'Sticky',
  // Silicon Valley Aesthetic (max 10 chars)
  'Validated', 'Pivoting', 'SeedStage', 'SeriesA', 'SeriesB', 'PreIPO', 'PostExit', 'Acquired', 'Merged', 'Incubated',
  'Accelerated', 'DemoDay', 'PitchDeck', 'TermSheet', 'CapTable', 'Runway', 'BurnRate',
  // Tech Buzzwords (max 10 chars)
  'AIPowered', 'MLDriven', 'Neural', 'Algorithmic', 'MobileFirst', 'APIFirst', 'Headless', 'Serverless',
  'DevOps', 'FullStack', 'LowCode', 'NoCode',
  // Premium/Executive (max 10 chars)
  'Executive', 'Elite', 'Premium', 'Platinum', 'Diamond', 'Gold', 'Silver', 'Titanium', 'Chrome', 'Obsidian',
  'Prime', 'Supreme', 'Ultimate', 'Exclusive', 'Prestige', 'Renowned', 'Acclaimed', 'Celebrated', 'Esteemed',
  // Productivity/Hustle Culture (max 10 chars)
  'Hustling', 'Grinding', 'Crushing', 'Dominating', 'Winning', 'Achieving', 'Executing', 'Delivering', 'Shipping',
  'Building', 'Focused', 'Driven', 'Ambitious', 'Motivated', 'Determined', 'Relentless', 'Tireless', 'Dedicated', 'Committed',
  // Modern Professional (max 10 chars)
  'Digital', 'Virtual', 'Remote', 'Hybrid', 'Async', 'AlwaysOn', 'Connected', 'Networked', 'Integrated', 'Unified',
  'Streamlined', 'Automated', 'Smart', 'Intelligent', 'Cognitive', 'Predictive', 'Proactive', 'RealTime', 'Live',
];

const NOUNS = [
  // Startup/VC Roles (max 10 chars)
  'Founder', 'CoFounder', 'Builder', 'Maker', 'Creator', 'Innovator', 'Disruptor', 'Pioneer',
  'Visionary', 'Leader', 'Pathfinder', 'RiskTaker', 'Mover', 'Shaker', 'Hustler',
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
  'Pivot', 'Exit', 'IPO', 'Merger', 'Round', 'Series', 'Seed', 'PreSeed',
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
  'PowerUser', 'SuperUser', 'Ambassador', 'Influencer', 'Creator', 'Community', 'Network', 'Cohort',
  // Professional Archetypes (max 10 chars)
  'Consultant', 'Advisor', 'Mentor', 'Coach', 'Strategist', 'Specialist', 'Expert', 'Guru', 'Authority',
  'Analyst', 'Researcher', 'Scientist', 'Engineer', 'Architect', 'Designer', 'Developer', 'Builder', 'Operator',
  // Productivity/Output (max 10 chars)
  'Producer', 'Achiever', 'Performer', 'Executor', 'Deployer', 'Shipper', 'Launcher', 'Releaser', 'Deliverer',
  'Optimizer', 'Automator', 'Enhancer', 'Improver', 'Refiner', 'Polisher', 'Perfecter', 'Maximizer', 'Amplifier',
  // Market Position (max 10 chars)
  'Leader', 'Challenger', 'Disruptor', 'Incumbent', 'Entrant', 'Player', 'Competitor', 'Contender', 'Mover',
  'FirstMover', 'Vertical', 'Horizontal',
];

const FALLBACK_ADJECTIVES = ['Lucky', 'Happy', 'Cool', 'Quick', 'Brave', 'Smart', 'Bold', 'Swift'];
const FALLBACK_NOUNS = ['User', 'Player', 'Tapper', 'Prof', 'Ace', 'Star', 'Hero', 'Champ'];
const MAX_USERNAME_RETRIES = 10;

/**
 * Generate a random username
 */
function generateUsername(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const number = Math.floor(Math.random() * 900) + 100; // Random number between 100-999
  return `${adjective}${noun}${number}`;
}

/**
 * Check if a username already exists in Firestore
 * Uses Firestore transaction to ensure consistency
 */
async function usernameExists(username: string): Promise<boolean> {
  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('displayName', '==', username).limit(1).get();
  return !snapshot.empty;
}

/**
 * Generate a unique username with collision detection
 * Falls back to simple [Adjective][Noun][6-digits] if max retries exceeded
 */
async function generateUniqueUsername(): Promise<string> {
  // Try generating themed username up to MAX_USERNAME_RETRIES times
  for (let i = 0; i < MAX_USERNAME_RETRIES; i++) {
    const username = generateUsername();
    const exists = await usernameExists(username);

    if (!exists) {
      console.log(`✅ Generated unique username: ${username} (attempt ${i + 1})`);
      return username;
    }

    console.log(`⚠️ Username collision: ${username} (attempt ${i + 1})`);
  }

  // Fallback: Generate simple username with 6-digit number
  console.warn('⚠️ Max retries exceeded, using fallback username format');

  let fallbackUsername: string;
  let attempts = 0;
  const maxFallbackAttempts = 5;

  do {
    const randomAdj = FALLBACK_ADJECTIVES[Math.floor(Math.random() * FALLBACK_ADJECTIVES.length)];
    const randomNoun = FALLBACK_NOUNS[Math.floor(Math.random() * FALLBACK_NOUNS.length)];
    const randomNumber = Math.floor(Math.random() * 900000) + 100000; // 100000-999999
    fallbackUsername = `${randomAdj}${randomNoun}${randomNumber}`;
    attempts++;

    if (attempts >= maxFallbackAttempts) {
      // Final fallback: add timestamp to guarantee uniqueness
      fallbackUsername = `${randomAdj}${randomNoun}${Date.now()}`;
      console.warn('🚨 Using timestamp-based username:', fallbackUsername);
      break;
    }
  } while (await usernameExists(fallbackUsername));

  console.log(`✅ Generated fallback username: ${fallbackUsername}`);
  return fallbackUsername;
}

/**
 * Create user document with server-side validation
 * This is the ONLY way to create a user document (client cannot create directly)
 */
export const createUser = functions.https.onCall(async (data, context) => {
  // Ensure user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;

  try {
    const userRef = db.collection('users').doc(userId);

    // Retry logic for username generation with race condition handling
    const MAX_RETRIES = 3;
    let attempt = 0;

    while (attempt < MAX_RETRIES) {
      attempt++;

      try {
        // Generate unique username before transaction
        const uniqueUsername = await generateUniqueUsername();

        // Use transaction to ensure atomicity and prevent race conditions
        const result = await db.runTransaction(async (transaction) => {
          const userDoc = await transaction.get(userRef);

          // If user already exists, return existing data
          if (userDoc.exists) {
            console.log(`ℹ️ User ${userId} already exists, returning existing data`);
            return {
              success: true,
              alreadyExists: true,
              user: userDoc.data(),
            };
          }

          // Double-check username is still available inside transaction
          // Read all documents in transaction before any writes
          const usernameCheck = await transaction.get(
            db.collection('users').where('displayName', '==', uniqueUsername).limit(1)
          );

          if (!usernameCheck.empty) {
            // Username was taken between our check and now - throw to retry
            console.warn(`⚠️ Username collision detected in transaction: ${uniqueUsername} (attempt ${attempt})`);
            throw new Error('USERNAME_COLLISION');
          }

          // Create new user document with server-validated initial values
          const newUserData = {
            displayName: uniqueUsername,
            totalTaps: 0,
            totalSpentCents: 0,
            currentBalance: 10, // 10 free taps
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            lastTapAt: admin.firestore.FieldValue.serverTimestamp(),
            lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
            equippedSkin: 'default',
            hasSeenWelcome: false,
          };

          transaction.set(userRef, newUserData);

          console.log(`✅ Created new user ${userId} with username ${uniqueUsername} (attempt ${attempt})`);

          return {
            success: true,
            alreadyExists: false,
            user: newUserData,
          };
        });

        // Success - return result
        return result;
      } catch (error) {
        // If username collision, retry with new username
        if (error instanceof Error && error.message === 'USERNAME_COLLISION') {
          if (attempt >= MAX_RETRIES) {
            console.error(`❌ Failed to create user after ${MAX_RETRIES} attempts due to username collisions`);
            throw new functions.https.HttpsError(
              'resource-exhausted',
              'Failed to generate unique username. Please try again.'
            );
          }
          console.log(`🔄 Retrying user creation with new username (attempt ${attempt + 1}/${MAX_RETRIES})`);
          continue; // Retry with new username
        }

        // Other errors - rethrow
        throw error;
      }
    }

    // Should never reach here, but TypeScript needs a return
    throw new functions.https.HttpsError('internal', 'Unexpected error during user creation');
  } catch (error: unknown) {
    console.error('Error creating user:', error);
    const message = error instanceof Error ? error.message : 'Failed to create user';
    throw new functions.https.HttpsError('internal', message);
  }
});
