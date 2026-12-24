// Browser preview only: typed, as there is no countdown wheel on the web.
import { DurationText, type DurationProps } from './DurationText';

export function DurationField(props: DurationProps) {
  return <DurationText {...props} />;
}
