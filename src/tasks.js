// One pending lookup or action per mounted shell, even during debounce.
export function createTasks() {
  let timer, controller

  function cancel() {
    clearTimeout(timer)
    controller?.abort()
  }

  function start() {
    cancel()
    controller = new AbortController()
    return controller.signal
  }

  function schedule(delay, work) {
    timer = setTimeout(work, delay)
  }

  return { start, cancel, schedule }
}
