import { version } from '../../../package.json';

export default function VersionPage() {
  return <div className="p-4">version: {version}</div>;
}
