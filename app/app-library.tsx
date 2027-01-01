import { CoastScenery } from './coast/art';
import { CoastIcon } from './coast/icons';
import { CoastIsland } from './coast/island';
import {
  ArrowRight,
  ChartNoAxesCombined,
  Dumbbell,
  LayoutGrid,
  Wallet,
} from 'lucide-react';

export type PotatoApp = 'journal' | 'finance' | 'workout';

export const potatoApps = {
  journal: {
    name: 'Potato Journal',
    caption: 'Trades, backtests, and performance',
    action: 'Open Journal',
    icon: ChartNoAxesCombined,
  },
  finance: {
    name: 'Potato Finance',
    caption: 'Income, expenses, and savings goals',
    action: 'Preview Finance',
    icon: Wallet,
    features: ['Monthly cash flow', 'Expense categories', 'Savings goals'],
  },
  workout: {
    name: 'Potato Workout',
    caption: 'Training plans, workouts, and records',
    action: 'Preview Workout',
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
          fallback={<LayoutGrid aria-hidden="true" size={16} />}
        />
      </span>
      <span>Potato OS</span>
    </span>
  );
}

export function AppLibrary({ onOpen }: { onOpen: (app: PotatoApp) => void }) {
  return (
    <div className="coast-app-stage">
      <CoastScenery scene="library" />
      <section className="potato-library" aria-labelledby="app-library-title">
        <div>
          <h1 id="app-library-title">Choose an app</h1>
          <p>Open your trading, finance, or workout workspace.</p>
        </div>
        <ul className="potato-app-grid" aria-label="Apps">
          {(['journal', 'finance', 'workout'] as const).map((app) => {
            const { name, caption, action, icon: Icon } = potatoApps[app];
            return (
              <li key={app}>
                <button
                  type="button"
                  className="potato-app-tile"
                  data-app={app}
                  onClick={() => onOpen(app)}
                >
                  <CoastIsland app={app} />
                  <span className="potato-app-icon">
                    <Icon aria-hidden="true" size={22} />
                  </span>
                  <strong>{name}</strong>
                  <span className="potato-app-caption">{caption}</span>
                  <span className="potato-app-action">
                    {action} <ArrowRight aria-hidden="true" size={15} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function AppPreview({
  app,
  onBack,
}: {
  app: Exclude<PotatoApp, 'journal'>;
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
            name={app === 'finance' ? 'Finance' : 'Workout'}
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
          <LayoutGrid aria-hidden="true" size={15} /> All apps
        </button>
      </section>
    </div>
  );
}
