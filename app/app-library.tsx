import { CoastScenery } from './coast/art';
import { CoastIcon } from './coast/icons';
import { ChartNoAxesCombined, Dumbbell, House, Wallet } from 'lucide-react';

type PotatoApp = 'journal' | 'finance' | 'workout';

export const potatoApps = {
  journal: {
    name: 'Potato Journal',
    caption: 'Trades, backtests, and performance',
    icon: ChartNoAxesCombined,
  },
  finance: {
    name: 'Potato Finance',
    caption: 'Debts, bills, and what’s left',
    icon: Wallet,
  },
  workout: {
    name: 'Potato Workout',
    caption: 'Training plans, workouts, and records',
    icon: Dumbbell,
    features: ['Training plans', 'Sets, reps, and weights', 'Personal records'],
  },
} as const;

export function PotatoBrand() {
  return (
    <span className="potato-brand">
      <span className="potato-brand-mark">
        <CoastIcon
          name="All apps"
          fallback={<House aria-hidden="true" size={16} />}
        />
      </span>
      <span>Potato OS</span>
    </span>
  );
}

export function AppPreview({
  app,
  onBack,
}: {
  app: Exclude<PotatoApp, 'journal' | 'finance'>;
  onBack: () => void;
}) {
  const { name, caption, icon: Icon, features } = potatoApps[app];
  return (
    <div className="coast-app-stage">
      <CoastScenery scene="library" />
      <section
        className="potato-library potato-app-preview"
        data-app={app}
        aria-labelledby="app-preview-title"
      >
        <span className="potato-app-icon">
          <CoastIcon
            name="Workout"
            fallback={<Icon aria-hidden="true" size={22} />}
          />
        </span>
        <div>
          <h1 id="app-preview-title">{name}</h1>
          <p>{caption}</p>
        </div>
        <div className="potato-app-plan">
          <h2>Planned features</h2>
          <ul>
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
        <button type="button" className="potato-crumb-button" onClick={onBack}>
          <House aria-hidden="true" size={15} /> Home
        </button>
      </section>
    </div>
  );
}
