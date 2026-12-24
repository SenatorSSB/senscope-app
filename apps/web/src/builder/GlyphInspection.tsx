import {useEffect,useState,useSyncExternalStore} from 'react';
import {DeviceInspection} from './deviceInspection/DeviceInspection';
import {DeviceInspectionPanel} from './deviceInspection/DeviceInspectionPanel';

// Kept separate from the profile-set uploader. The diagnostic display only
// receives a read capability. Closing it releases the same serial lock.
export default function GlyphInspection({onClose}:{onClose():void}) {
  const [diagnostics]=useState(()=>new DeviceInspection());
  const device=useSyncExternalStore(diagnostics.subscribe,diagnostics.getSnapshot);
  useEffect(()=>diagnostics.attach(),[diagnostics]);
  const canLeave=['disconnected','error','unsupported','permission_required'].includes(device.session.phase) &&
    !device.session.cleanupPending && !device.action && !device.session.identity;
  return <section className="ide-glyph-card">
    <h2>Advanced device inspection</h2>
    <button disabled={!canLeave} onClick={onClose}>Back to installed library</button>
    {!canLeave && <p>Disconnect from inspection before returning to the library.</p>}
    <DeviceInspectionPanel inspection={diagnostics}/>
  </section>;
}
