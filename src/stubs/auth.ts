export type AuthState = { error?: string; success?: string } | undefined;

function unavailable(): never {
  throw new Error("Démo statique : l’authentification est désactivée.");
}

export async function loginAction(
  _previousState: AuthState,
  _formData: FormData,
): Promise<AuthState> {
  unavailable();
}

export async function signupAction(
  _previousState: AuthState,
  _formData: FormData,
): Promise<AuthState> {
  unavailable();
}

export async function logoutAction(): Promise<void> {
  unavailable();
}