import { useLocation } from 'react-router-dom';

/** Given to `navigate`, a page of the bar opens beside the one before it, with a way back. */
export const beside = { state: { beside: true } };

export const useOpenedBeside = (): boolean => (useLocation().state as { beside?: boolean } | null)?.beside === true;
