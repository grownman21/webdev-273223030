// Report actionable startup failures without printing connection strings or passwords.
function startupFailure(phase,error) {
  if(phase==='demo configuration') {
    return 'Startup failed during demo configuration. Set DEMO_ORGANIZER_PASSWORD, DEMO_MEMBER_PASSWORD and DEMO_OTHER_PASSWORD to distinct 12–256 character values, or set SEED_DEMO_DATA=false.';
  }
  const hints={
    '28P01':'Database authentication failed. Copy the current connection string from Neon Connect into DATABASE_URL.',
    '28000':'Database authorization failed. Check the Neon connection role in DATABASE_URL.',
    '3D000':'Database not found. Check the database name in the Neon connection string.',
    '42501':'Database permission denied. Use a Neon role allowed to create and migrate tables.',
    ENOTFOUND:'Database host not found. Check the hostname in DATABASE_URL.',
    EAI_AGAIN:'Database hostname lookup failed. Check the Neon host and retry.',
    ECONNREFUSED:'Database connection refused. Check the Neon endpoint and retry.',
    ECONNRESET:'Database connection was reset. Check the Neon endpoint and retry.',
    ETIMEDOUT:'Database connection timed out. Check Neon availability and retry.',
    ERR_INVALID_URL:'DATABASE_URL is not a valid connection URL. Copy it from Neon Connect.',
    SELF_SIGNED_CERT_IN_CHAIN:'Database TLS verification failed. Check the Neon TLS connection settings.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE:'Database TLS verification failed. Check the Neon TLS connection settings.'
  };
  const hint=Object.hasOwn(hints,error?.code)?hints[error.code]:
    /timeout exceeded when trying to connect|connection timeout/i.test(error?.message||'')?
      'Database connection timed out. Check Neon availability and retry.':
      'Check DATABASE_URL and database availability. Review the demo seed configuration if seeding is enabled.';
  return 'Startup failed during '+phase+'. '+hint;
}
module.exports={startupFailure};
