import { jwtDecode } from 'jwt-decode';

/** The id of the user whom a token of the backend belongs to. */
export function getTokenUserId(token: string): string | undefined {
  try {
    return jwtDecode<{ sub?: string }>(token).sub;
  } catch {
    return undefined;
  }
}
