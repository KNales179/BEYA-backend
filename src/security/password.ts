import argon2 from "argon2";

const ARGON2_OPTIONS: argon2.Options & {
  raw?: false;
} = {
  type: argon2.argon2id,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 1,
};

export async function hashPassword(
  password: string,
): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  suppliedPassword: string,
): Promise<boolean> {
  try {
    return await argon2.verify(
      passwordHash,
      suppliedPassword,
    );
  } catch {
    return false;
  }
}