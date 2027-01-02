import { CalendarRange, Search, Users, UtensilsCrossed, Zap } from 'lucide-react';
import { useState } from 'react';
import { useAdminStatsQuery, useAdminUsersQuery, useProfileQuery, useResetUserPasswordMutation, useSetUserActiveMutation } from '../api/hooks';
import type { AdminUser } from '../api/types';
import { Button, Confirm, Empty, Loaded, PageHead, Stat, useAction } from '../components/ui';
import { whole } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';

function ResetDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [reset, { data, isLoading }] = useResetUserPasswordMutation();
  const act = useAction();
  if (data) {
    return (
      <Confirm title="Temporary password" action="Copy password" closeLabel="Done" danger={false} onClose={onClose} onConfirm={() => void act(navigator.clipboard.writeText(data.temporaryPassword), 'Password copied')}>
        <p>Give this to {user.name}. It is shown only once, and they should change it after logging in.</p>
        <p className="secret">{data.temporaryPassword}</p>
      </Confirm>
    );
  }
  return (
    <Confirm title={`Reset the password for ${user.name}?`} action="Reset password" busy={isLoading} onClose={onClose} onConfirm={() => void act(reset(user.id).unwrap())}>
      <p>They are logged out everywhere and need the temporary password to get back in.</p>
    </Confirm>
  );
}

export default function Admin() {
  const { data: me } = useProfileQuery();
  const [search, setSearch] = useState('');
  const stats = useAdminStatsQuery();
  const users = useAdminUsersQuery(useDebounced(search.trim()));
  const [setActive, { isLoading }] = useSetUserActiveMutation();
  const [suspending, setSuspending] = useState<AdminUser | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const act = useAction();
  if (me && me.role !== 'admin') return <><PageHead title="Admin" /><Empty>Only admins can see this page.</Empty></>;
  return (
    <>
      <PageHead title="Admin" intro="Users and activity across Macro." />
      <div className="dash">
      {stats.data && (
        <dl className="stats">
          <Stat icon={Users} label="Users" value={whole(stats.data.users.total)} note={`${whole(stats.data.users.verified)} verified`} />
          <Stat icon={Zap} label="Active today" value={whole(stats.data.activity.activeUsersToday)} />
          <Stat icon={CalendarRange} label="Active this week" value={whole(stats.data.activity.activeUsersThisWeek)} />
          <Stat icon={UtensilsCrossed} label="Meals logged" value={whole(stats.data.diary.totalEntries)} />
        </dl>
      )}
      <section className="card">
      <div className="toolbar"><h2>Users</h2><label className="search"><Search size={20} aria-hidden="true" /><input type="search" aria-label="Find a user by name or email" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
      <Loaded query={users}>
        {(list) => list.length === 0 ? <p className="muted">No users match.</p> : (
          <div className="scroll"><table className="users">
            <thead><tr><th>Name</th><th>Email</th><th>Status</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>{list.map((u) => (
              <tr key={u.id}>
                <td>{u.name}{u.role === 'admin' && <span className="tag">Admin</span>}</td><td>{u.email}{!u.emailVerified && <small>Not verified</small>}</td><td><span className={`tag tag-${u.status}`}>{u.status.charAt(0).toUpperCase() + u.status.slice(1)}</span></td>
                <td>{u.id !== me?.id && <div className="row end">
                  <Button variant="text" aria-label={`Reset password for ${u.name}`} onClick={() => setResetting(u)}>Reset password</Button>
                  {u.status === 'suspended'
                    ? <Button variant="text" disabled={isLoading} aria-label={`Reactivate ${u.name}`} onClick={() => void act(setActive({ id: u.id, active: true }).unwrap(), `${u.name} can log in again`)}>Reactivate</Button>
                    : <Button variant="text" aria-label={`Suspend ${u.name}`} onClick={() => setSuspending(u)}>Suspend</Button>}
                </div>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Loaded>
      </section>
      </div>
      {suspending && (
        <Confirm title={`Suspend ${suspending.name}?`} action="Suspend" busy={isLoading} onClose={() => setSuspending(null)}
          onConfirm={() => void act(setActive({ id: suspending.id, active: false }).unwrap(), `${suspending.name} is suspended`).then((ok) => { if (ok) setSuspending(null); })}>
          <p>They are logged out and cannot log in until you reactivate them.</p>
        </Confirm>
      )}
      {resetting && <ResetDialog user={resetting} onClose={() => setResetting(null)} />}
    </>
  );
}
