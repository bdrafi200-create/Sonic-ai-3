import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, Panel } from '../components/ui/kit';

export default function NotFound() {
  return (
    <Panel className="mx-auto mt-10 max-w-md p-8 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-aqua/25 bg-aqua/10 text-aqua">
        <Compass size={22} />
      </div>
      <h1 className="font-display text-lg font-semibold text-ink">This console does not exist</h1>
      <p className="mt-1.5 text-xs leading-relaxed text-mute">
        The route you opened is not part of SONIC AI. Return to the command deck to continue.
      </p>
      <Link to="/" className="mt-4 inline-block">
        <Button variant="primary">Back to dashboard</Button>
      </Link>
    </Panel>
  );
}
