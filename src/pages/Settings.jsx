import { useRef, useState } from 'react';
import { DatabaseBackup, Download, Eraser, RotateCcw, Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { PageHeader } from '../components/common/Display.jsx';
import { Field } from '../components/common/Field.jsx';
import { Segmented } from '../components/common/Segmented.jsx';
import { CurrencyDialog } from '../components/settings/CurrencyDialog.jsx';
import { ProfileCard } from '../components/settings/ProfileCard.jsx';
import { CURRENCIES, DATE_FORMATS } from '../data/constants.js';
import { createEmptyState, createInitialState } from '../data/initialData.js';
import { useFinance } from '../hooks/useFinance.js';
import { downloadBackup, downloadTransactionsCsv } from '../services/exportService.js';
import { normalizeState } from '../services/storageService.js';
import { formatDate, todayISO } from '../utils/dateHelpers.js';

const NOTIFICATIONS = [
  { key: 'billReminders', label: 'Bill reminders', detail: 'Overdue bills and bills due within 7 days' },
  { key: 'budgetAlerts', label: 'Budget alerts', detail: 'When spending passes 80% or goes over a budget' },
  { key: 'goalUpdates', label: 'Goal updates', detail: 'Targets reached and target dates coming up' },
];

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export default function Settings() {
  const { state, actions } = useFinance();
  const { settings } = state;
  const [dialog, setDialog] = useState(null);
  const importInput = useRef(null);
  const close = () => setDialog(null);

  const readBackup = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const result = normalizeState(JSON.parse(await file.text()));
      if (!result) throw new Error('Not a backup');
      setDialog({ mode: 'import', ...result });
    } catch {
      toast.error('This file is not a Hisaab backup.');
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Profile, preferences and your data" />
      <div className="settings-grid">
        <ProfileCard key={`${settings.profile.name}|${settings.profile.email}`} />

        <Card title="Preferences" subtitle="Changes apply straight away">
          <div className="form-grid">
            <Field as="select" label="Currency" value={settings.currency} onChange={(event) => setDialog({ mode: 'currency', currency: event.target.value })}>
              {Object.entries(CURRENCIES).map(([code, { name }]) => <option key={code} value={code}>{code} · {name}</option>)}
            </Field>
            <Field as="select" label="Date format" value={settings.dateFormat} onChange={(event) => actions.updateSettings({ dateFormat: event.target.value })}>
              {DATE_FORMATS.map((format) => <option key={format} value={format}>{formatDate(todayISO(), format)}</option>)}
            </Field>
          </div>
          <div className="setting-line">
            <span>Theme</span>
            <Segmented label="Theme" options={THEMES} value={settings.theme} onChange={(theme) => actions.updateSettings({ theme })} />
          </div>
        </Card>

        <Card title="Notifications" subtitle="What the bell and pop-up messages tell you about">
          <ul className="switches">
            {NOTIFICATIONS.map(({ key, label, detail }) => (
              <li key={key}>
                <label>
                  <span><strong>{label}</strong><small>{detail}</small></span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={settings.notifications[key]}
                    onChange={(event) => actions.updateSettings({ notifications: { ...settings.notifications, [key]: event.target.checked } })}
                  />
                </label>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Your data" subtitle="Everything is saved in this browser, so keep a backup">
          <ul className="data-actions">
            <li>
              <span><strong>Transactions</strong><small>Spreadsheet file for Excel or Google Sheets</small></span>
              <Button variant="secondary" className="btn-s" icon={Download} disabled={!state.transactions.length} onClick={() => { downloadTransactionsCsv(state.transactions, state.categories, settings.currency); toast.success('Transactions exported.'); }}>Export CSV</Button>
            </li>
            <li>
              <span><strong>Full backup</strong><small>All records and settings in one file</small></span>
              <Button variant="secondary" className="btn-s" icon={DatabaseBackup} onClick={() => { downloadBackup(state); toast.success('Backup downloaded.'); }}>Download</Button>
            </li>
            <li>
              <span><strong>Restore backup</strong><small>Replace current data with a backup file</small></span>
              <Button variant="secondary" className="btn-s" icon={Upload} onClick={() => importInput.current.click()}>Choose file</Button>
              <input ref={importInput} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={readBackup} />
            </li>
            <li>
              <span><strong>Reset demo data</strong><small>Go back to the sample records</small></span>
              <Button variant="danger-quiet" className="btn-s" icon={RotateCcw} onClick={() => setDialog({ mode: 'reset' })}>Reset</Button>
            </li>
            <li>
              <span><strong>Start fresh</strong><small>Remove all records and use your own</small></span>
              <Button variant="danger-quiet" className="btn-s" icon={Eraser} onClick={() => setDialog({ mode: 'clear' })}>Clear all</Button>
            </li>
          </ul>
        </Card>
      </div>

      {dialog?.mode === 'currency' && <CurrencyDialog currency={dialog.currency} onClose={close} />}
      {dialog?.mode === 'reset' && (
        <ConfirmDialog
          title="Reset to demo data?"
          confirmLabel="Reset demo data"
          onClose={close}
          onConfirm={() => {
            // Demo amounts are in rupees, so the currency goes back with them.
            actions.replaceState(createInitialState(new Date(), { ...settings, currency: 'PKR' }));
            toast.success('Demo data restored.');
          }}
        >
          <p>All your records will be replaced with the sample data and the currency set to PKR. Your profile and other settings stay.</p>
          <p>This cannot be undone. Download a backup first if you may need your records.</p>
        </ConfirmDialog>
      )}
      {dialog?.mode === 'clear' && (
        <ConfirmDialog
          title="Clear all records?"
          confirmLabel="Clear all records"
          onClose={close}
          onConfirm={() => {
            actions.replaceState(createEmptyState(settings));
            toast.success('All records cleared.');
          }}
        >
          <p>Every transaction, budget, goal, bill and custom category will be deleted. Your profile and settings stay.</p>
          <p>This cannot be undone. Download a backup first if you may need your records.</p>
        </ConfirmDialog>
      )}
      {dialog?.mode === 'import' && (
        <ConfirmDialog
          title="Restore this backup?"
          confirmLabel="Restore backup"
          tone="primary"
          onClose={close}
          onConfirm={() => {
            actions.replaceState(dialog.state);
            toast.success('Backup restored.');
          }}
        >
          <p>It contains {dialog.state.transactions.length} transactions, {dialog.state.goals.length} goals and {dialog.state.bills.length} bills, and will replace your current data.</p>
          {dialog.dropped > 0 && <p>{dialog.dropped} damaged records in the file will be skipped.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
