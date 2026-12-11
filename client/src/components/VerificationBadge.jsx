import { ShieldCheck, Users, UserCheck } from 'lucide-react';

export function VerificationBadge({ status }) {
  if (status === 'independently_verified') {
    return (
      <span className="badge badge-verified" title="Verified by mentor or organization evaluator">
        <ShieldCheck size={12} /> Independently Verified
      </span>
    );
  }
  if (status === 'peer_reviewed') {
    return (
      <span className="badge badge-peer" title="Validated through structured peer rubric review">
        <Users size={12} /> Peer Reviewed
      </span>
    );
  }
  return (
    <span className="badge badge-self" title="Self-declared by user">
      <UserCheck size={12} /> Self-Declared
    </span>
  );
}
