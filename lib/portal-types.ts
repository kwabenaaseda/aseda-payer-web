import type { PortalCreditBalance } from './portal-api';

export type PortalCreditSummary = {
  beneficiaryId: number;
  firstName: string;
  lastName: string;
  accessProfile: string;
  /** null means the balances could not be loaded (see error) or are still loading. */
  balances: PortalCreditBalance[] | null;
  error: boolean;
};

export type FundingDistributionLine = {
  feeDefinitionId: number | null;
  amountMinor: string;
};

export type FundingDraft = {
  amountMinor: string;
  distribution: FundingDistributionLine[];
};
