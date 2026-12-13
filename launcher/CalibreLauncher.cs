using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace CalibreLauncher
{
    internal static class Program
    {
        [STAThread]
        private static int Main(string[] args)
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string scriptPath = Path.Combine(baseDir, "launch.pyw");
            if (!File.Exists(scriptPath))
            {
                MessageBox.Show(
                    "launch.pyw not found next to CALIBRE.exe.",
                    "CALIBRE // 730",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            string pythonExe = FindPythonW();
            if (pythonExe == null)
            {
                MessageBox.Show(
                    "Python 3 runtime (pythonw.exe / py.exe) was not found in PATH.",
                    "CALIBRE // 730",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            var psi = new ProcessStartInfo
            {
                FileName = pythonExe,
                Arguments = "\"" + scriptPath + "\"",
                WorkingDirectory = baseDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };

            try
            {
                Process.Start(psi);
                return 0;
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Failed to launch CALIBRE // 730:\n" + ex.Message,
                    "CALIBRE // 730",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }
        }

        private static string FindPythonW()
        {
            string[] candidates = new[]
            {
                @"C:\Program Files\PyManager\pythonw.exe",
                @"C:\Program Files\PyManager\python.exe"
            };
            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string dir in pathEnv.Split(';'))
            {
                if (string.IsNullOrWhiteSpace(dir)) continue;
                string pw = Path.Combine(dir.Trim(), "pythonw.exe");
                if (File.Exists(pw)) return pw;
                string py = Path.Combine(dir.Trim(), "pyw.exe");
                if (File.Exists(py)) return py;
            }
            return "pythonw.exe";
        }
    }
}
