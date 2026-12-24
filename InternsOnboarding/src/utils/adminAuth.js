import { supabase } from "@/lib/supabase";

/* =======================================
   Admin Login
======================================= */

export async function loginAdmin(
  email,
  password
) {
  if (!email || !password) {
    throw new Error(
      "Email and password are required."
    );
  }

  const {
    data,
    error,
  } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    console.error(
      "Admin login error:",
      error
    );

    throw new Error(
      error.message
    );
  }

  if (!data?.user) {
    throw new Error(
      "Login failed."
    );
  }

  /*
   * Verify that this Auth user is actually
   * present in intern.admin_users.
   *
   * We do this through the Edge Function
   * rather than trusting frontend data.
   */

  const {
    data: adminResponse,
    error: adminError,
  } =
    await supabase.functions.invoke(
      "admin-api",
      {
        body: {
          action: "getCurrentAdmin",
        },
      }
    );

  if (adminError) {
    await supabase.auth.signOut();

    throw adminError;
  }

  if (
    !adminResponse?.success
  ) {
    await supabase.auth.signOut();

    throw new Error(
      adminResponse?.message ||
        "User is not authorized as an admin."
    );
  }

  return {
    success: true,
    user: data.user,
    session: data.session,
    admin: adminResponse.admin,
  };
}

/* =======================================
   Check Login
======================================= */

export async function isAdminLoggedIn() {
  const {
    data,
  } = await supabase.auth.getSession();

  return !!data?.session;
}

/* =======================================
   Get Current Session
======================================= */

export async function getAdminSession() {
  const {
    data,
    error,
  } = await supabase.auth.getSession();

  if (error) {
    console.error(
      "Failed to get admin session:",
      error
    );

    return null;
  }

  return data?.session ?? null;
}

/* =======================================
   Logout
======================================= */

export async function logoutAdmin() {
  const {
    error,
  } = await supabase.auth.signOut();

  if (error) {
    console.error(
      "Logout error:",
      error
    );

    throw error;
  }
}