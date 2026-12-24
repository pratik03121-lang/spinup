export type PasswordChangeState = {
  ok: boolean;
  message?: string;
};

export type PasswordChangeAction = (
  previousState: PasswordChangeState,
  formData: FormData,
) => Promise<PasswordChangeState>;
