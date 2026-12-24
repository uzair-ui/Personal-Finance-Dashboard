import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { EmptyState } from '../components/common/Display.jsx';

export default function NotFound() {
  return (
    <EmptyState icon={Search} title="Page not found" action={<Link className="btn btn-primary" to="/">Go to dashboard</Link>}>
      The address may be mistyped, or the page may have moved.
    </EmptyState>
  );
}
