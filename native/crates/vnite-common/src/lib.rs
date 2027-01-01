//! Shared functionality used by both the Node.js native addon
//! and the standalone process monitor.

use windows::{
  core::{Result, PWSTR},
  Win32::{
    Foundation::{CloseHandle, HANDLE},
    Security::{GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY},
    System::Threading::{
      GetCurrentProcess, OpenProcess, OpenProcessToken, QueryFullProcessImageNameW,
      PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    },
  },
};

// RAII wrapper for Windows handles to ensure they're always closed
pub struct HandleGuard(pub HANDLE);

impl HandleGuard {
  pub fn new(handle: HANDLE) -> Self {
    Self(handle)
  }
}

impl Drop for HandleGuard {
  fn drop(&mut self) {
    unsafe {
      let _ = CloseHandle(self.0);
    }
  }
}

/// Query the full path on an existing process handle, preserving Windows errors.
pub fn query_process_path(handle: HANDLE) -> Result<String> {
  // Use larger buffer to prevent truncation, including long Windows paths.
  let mut buffer = vec![0u16; 32768];
  let mut size = buffer.len() as u32;
  unsafe {
    QueryFullProcessImageNameW(
      handle,
      PROCESS_NAME_WIN32,
      PWSTR(buffer.as_mut_ptr()),
      &mut size,
    )?;
  }
  // Safe bounds check before slicing
  Ok(String::from_utf16_lossy(
    &buffer[..(size as usize).min(buffer.len())],
  ))
}

/// Query a PID with limited query access, preserving Windows errors.
pub fn query_process_path_by_pid(pid: u32) -> Result<String> {
  // Use RAII guard to ensure handle is always closed
  let handle = HandleGuard(unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)? });
  query_process_path(handle.0)
}

/// Open a process token with query access only.
pub fn open_process_token(process: HANDLE) -> Result<HandleGuard> {
  let mut token = HANDLE::default();
  unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token)? };
  Ok(HandleGuard::new(token))
}

/// Check if the current process is running with administrative privileges.
pub fn is_elevated() -> Result<bool> {
  let token = open_process_token(unsafe { GetCurrentProcess() })?;
  let mut elevation = TOKEN_ELEVATION::default();
  let mut size = 0;
  unsafe {
    GetTokenInformation(
      token.0,
      TokenElevation,
      Some(std::ptr::from_mut(&mut elevation).cast()),
      std::mem::size_of_val(&elevation) as u32,
      &mut size,
    )?;
  }
  Ok(elevation.TokenIsElevated != 0)
}
