'use client';

import { useState, type CSSProperties } from 'react';
import { pipShades, type City, type PipShade, type Prefs } from '@/lib/os';
import { savePrefs } from '@/lib/os-store';
import { cityUrl, readCities } from '@/lib/weather';
import { coastCue } from '../coast/life';
import { OsPanel, osReport, OsSwitch } from './shared';
import { publicJson } from './weather';

const change = (next: Partial<Prefs>) =>
  void savePrefs(next).then((failure) => osReport(failure, () => change(next)));

/** Everything here is saved as it is changed. */
export function HomeSettings({
  prefs,
  bring,
  close,
}: {
  prefs: Prefs;
  /** Opens the grandOs import. */
  bring: () => void;
  close: () => void;
}) {
  const { pip, city } = prefs;
  const [cities, setCities] = useState<City[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(name: string) {
    if (name.trim().length < 2 || busy) return;
    setBusy(true);
    setNote('');
    try {
      const found = readCities(await publicJson(cityUrl(name)));
      setCities(found);
      if (!found.length) setNote('No city with that name. Try a bigger one.');
    } catch {
      setNote('Couldn’t search right now. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <OsPanel
      title="Home settings"
      note="Changes are saved as you make them."
      close={close}
    >
      <div className="finance-form">
        <label className="finance-field">
          Your name
          <input
            defaultValue={prefs.name}
            maxLength={30}
            autoComplete="off"
            placeholder="So Home can say hello"
            onBlur={({ target }) => {
              const name = target.value.trim();
              if (name !== prefs.name) change({ name });
            }}
            onKeyDown={(event) =>
              event.key === 'Enter' && event.currentTarget.blur()
            }
          />
        </label>

        <form
          className="finance-field"
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get('city');
            void search(typeof name === 'string' ? name : '');
          }}
        >
          <label htmlFor="os-city">
            Your city <small>{city ? city.name : 'for the real weather'}</small>
          </label>
          <span className="os-field-row">
            <input
              id="os-city"
              name="city"
              maxLength={90}
              autoComplete="off"
              placeholder={city ? 'Change it to…' : 'Manila'}
            />
            <button className="finance-button" disabled={busy}>
              {busy ? 'Searching…' : 'Find'}
            </button>
          </span>
          {note && <output>{note}</output>}
          {cities.length > 0 && (
            <ul className="os-choices">
              {cities.map((one) => (
                <li key={one.latitude + ',' + one.longitude}>
                  <button
                    type="button"
                    onClick={() => {
                      coastCue('save');
                      change({ city: one });
                      setCities([]);
                    }}
                  >
                    {one.name} <small>{one.region}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
        {city && (
          <>
            <OsSwitch
              label="Show °F"
              on={prefs.fahrenheit}
              change={(fahrenheit) => change({ fahrenheit })}
            />
            <OsSwitch
              label="Let it rain on Home when it rains there"
              on={prefs.rain}
              change={(rain) => change({ rain })}
            />
            <button
              type="button"
              className="finance-quiet"
              onClick={() => change({ city: null })}
            >
              Forget my city
            </button>
          </>
        )}

        <label className="finance-field">
          Your robot’s name
          <input
            defaultValue={pip.name}
            maxLength={16}
            autoComplete="off"
            onBlur={({ target }) => {
              const name = target.value.trim();
              if (!name) target.value = pip.name;
              else if (name !== pip.name) change({ pip: { ...pip, name } });
            }}
            onKeyDown={(event) =>
              event.key === 'Enter' && event.currentTarget.blur()
            }
          />
        </label>
        <fieldset className="os-shades">
          <legend>{pip.name}’s color</legend>
          {(Object.keys(pipShades) as PipShade[]).map((shade) => (
            <button
              key={shade}
              type="button"
              aria-label={shade}
              aria-pressed={pip.shade === shade}
              style={{ '--shade': pipShades[shade] } as CSSProperties}
              onClick={() => change({ pip: { ...pip, shade } })}
            />
          ))}
        </fieldset>
        <OsSwitch
          label={`Show ${pip.name} on Home`}
          on={!pip.hidden}
          change={(shown) => change({ pip: { ...pip, hidden: !shown } })}
        />
        <button type="button" className="finance-quiet" onClick={bring}>
          Bring my things from grandOs
        </button>
      </div>
    </OsPanel>
  );
}
