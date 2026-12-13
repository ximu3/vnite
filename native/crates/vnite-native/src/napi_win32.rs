use napi::bindgen_prelude::{AsyncTask, Buffer, Status};
use napi::{Env, Task};
use napi_derive::napi;
use windows::Win32::Foundation::ERROR_CANCELLED;

use crate::win32;

#[napi(js_name = "getProcessPath")]
pub fn get_process_path(pid: u32) -> String {
  win32::query_process_path_by_pid(pid).unwrap_or_default()
}

pub struct LaunchTask {
  exe: String,
  args: Vec<String>,
  elevated: bool,
}

#[napi]
impl Task for LaunchTask {
  type Output = u32;
  type JsValue = u32;

  // Keep the blocking UAC wait off the async runtime's worker threads. COM
  // initialization and launch stay together on the blocking thread.
  fn compute(&mut self) -> napi::Result<u32> {
    win32::launch_process(&self.exe, &self.args, self.elevated).map_err(|code| {
      let status = if code == ERROR_CANCELLED.0 {
        Status::Cancelled
      } else {
        Status::GenericFailure
      };
      let kind = if self.elevated { "Elevated" } else { "Process" };
      napi::Error::new(status, format!("{kind} launch failed ({code})"))
    })
  }

  fn resolve(&mut self, _env: Env, pid: u32) -> napi::Result<u32> {
    Ok(pid)
  }
}

/// Launch an executable through the Windows shell with optional elevation and return its PID.
#[napi(js_name = "launchProcess")]
pub fn launch_process(exe: String, args: Vec<String>, elevated: bool) -> AsyncTask<LaunchTask> {
  AsyncTask::new(LaunchTask {
    exe,
    args,
    elevated,
  })
}

/// Requests termination of matching paths, requesting elevation only when needed.
#[napi(js_name = "terminateProcesses")]
pub async fn terminate_processes(paths: Vec<String>) -> napi::Result<()> {
  tokio::task::spawn_blocking(move || win32::terminate_processes(&paths))
    .await
    .map_err(|_| napi::Error::from_reason("Process termination task failed"))?
    .map_err(|error| {
      let status = if error.code() == ERROR_CANCELLED.to_hresult() {
        Status::Cancelled
      } else {
        Status::GenericFailure
      };
      napi::Error::new(status, format!("Process termination failed: {error}"))
    })
}

#[napi(js_name = "isElevatedPrivilege")]
pub fn is_elevated_privilege() -> bool {
  win32::is_elevated_privilege()
}

#[napi(js_name = "extractExecutableIcon")]
pub async fn extract_executable_icon(path: String) -> napi::Result<Buffer> {
  win32::extract_executable_icon(&path)
    .map(Buffer::from)
    .map_err(napi::Error::from_reason)
}

#[napi(js_name = "sendSystemNotification")]
pub fn send_notification(
  app_id: String,
  title: Option<String>,
  line1: Option<String>,
  line2: Option<String>,
  image_path: Option<String>,
  silent: Option<bool>,
) {
  win32::send_notification(app_id, title, line1, line2, image_path, silent);
}
