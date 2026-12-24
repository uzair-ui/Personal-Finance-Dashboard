import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import { useFinance } from '../../hooks/useFinance.js';
import { fileToAvatar } from '../../utils/image.js';
import { validateProfile } from '../../utils/validators.js';
import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';
import { Field } from '../common/Field.jsx';
import { Avatar } from '../layout/Avatar.jsx';

export function ProfileCard() {
  const { state, actions } = useFinance();
  const saved = state.settings.profile;
  const [draft, setDraft] = useState({ name: saved.name, email: saved.email });
  const [errors, setErrors] = useState({});
  const fileInput = useRef(null);
  const isDirty = draft.name !== saved.name || draft.email !== saved.email;

  const submit = (event) => {
    event.preventDefault();
    const found = validateProfile(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    const profile = { ...saved, name: draft.name.trim(), email: draft.email.trim() };
    actions.updateSettings({ profile });
    setDraft({ name: profile.name, email: profile.email });
    toast.success('Profile saved.');
  };

  const changeAvatar = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      actions.updateSettings({ profile: { ...saved, avatar: await fileToAvatar(file) } });
      toast.success('Photo updated.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const change = (name) => (event) => {
    setDraft({ ...draft, [name]: event.target.value });
    setErrors({ ...errors, [name]: undefined });
  };

  return (
    <Card title="Profile" subtitle="Stored only in this browser">
      <div className="profile-photo">
        <Avatar profile={saved} size={64} />
        <div className="button-row">
          <Button variant="secondary" className="btn-s" icon={Upload} onClick={() => fileInput.current.click()}>Upload photo</Button>
          {saved.avatar && (
            <Button variant="ghost" className="btn-s" onClick={() => actions.updateSettings({ profile: { ...saved, avatar: '' } })}>Remove</Button>
          )}
          <input ref={fileInput} type="file" accept="image/*" hidden aria-label="Profile photo" onChange={changeAvatar} />
        </div>
      </div>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Field label="Full name" autoComplete="name" maxLength={60} value={draft.name} error={errors.name} onChange={change('name')} />
          <Field label="Email" type="email" autoComplete="email" value={draft.email} error={errors.email} onChange={change('email')} />
        </div>
        <Button type="submit" disabled={!isDirty} className="form-submit">Save profile</Button>
      </form>
    </Card>
  );
}
