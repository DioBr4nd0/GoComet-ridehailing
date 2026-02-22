import { query } from '../config/database.js';
import type { User, UserType } from '../types/index.js';

export const createUser = async (
  email: string,
  name: string,
  type: UserType,
  phone?: string,
  id?: string
): Promise<User> => {
  let result;
  if (id) {
    result = await query<User>(
      `INSERT INTO users (id, email, name, type, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, email, name, type, phone || null]
    );
  } else {
    result = await query<User>(
      `INSERT INTO users (email, name, type, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [email, name, type, phone || null]
    );
  }
  
  return result[0];
};

export const getUserById = async (userId: string): Promise<User | null> => {
  const result = await query<User>('SELECT * FROM users WHERE id = $1', [userId]);
  return result[0] || null;
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
  const result = await query<User>('SELECT * FROM users WHERE email = $1', [email]);
  return result[0] || null;
};

export const updateUser = async (
  userId: string,
  data: { name?: string; phone?: string }
): Promise<User | null> => {
  const updates: string[] = [];
  const values: unknown[] = [];
  let paramCount = 1;

  if (data.name) {
    updates.push(`name = $${paramCount++}`);
    values.push(data.name);
  }
  if (data.phone !== undefined) {
    updates.push(`phone = $${paramCount++}`);
    values.push(data.phone);
  }

  if (updates.length === 0) {
    return getUserById(userId);
  }

  values.push(userId);
  const result = await query<User>(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
    values
  );
  
  return result[0] || null;
};

export const deleteUser = async (userId: string): Promise<boolean> => {
  const result = await query('DELETE FROM users WHERE id = $1', [userId]);
  return result.length > 0;
};
