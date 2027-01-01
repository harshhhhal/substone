using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

internal static class Launcher
{
    private static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    private static readonly string Root = Path.Combine(Local, "Substone");
    private static readonly string App = Path.Combine(Root, "app");

    private static int Run(string program, string arguments, string directory, string nodeDir = null)
    {
        var start = new ProcessStartInfo(program, arguments) {
            WorkingDirectory = directory, UseShellExecute = false
        };
        if (nodeDir != null)
            start.EnvironmentVariables["PATH"] = nodeDir + ";" + Environment.GetEnvironmentVariable("PATH");
        using (var process = Process.Start(start))
        {
            process.WaitForExit();
            return process.ExitCode;
        }
    }

    private static string FindNode()
    {
        // Search installed locations, never the download directory.
        var installed = Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.Machine) + ";" +
                        Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.User);
        var paths = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs") + ";" + installed;
        foreach (var entry in paths.Split(';'))
        {
            var dir = Environment.ExpandEnvironmentVariables(entry.Trim().Trim('"'));
            if (dir.Length < 3 || dir[1] != ':' || dir[2] != '\\') continue;
            var exe = Path.Combine(dir, "node.exe");
            if (!File.Exists(exe) || !File.Exists(Path.Combine(dir, @"node_modules\npm\bin\npx-cli.js"))) continue;
            var v = FileVersionInfo.GetVersionInfo(exe);
            if (v.FileMajorPart > 22 || (v.FileMajorPart == 22 && v.FileMinorPart >= 12) ||
                (v.FileMajorPart == 20 && v.FileMinorPart >= 19)) return dir;
        }
        return null;
    }

    private static string InstallNode()
    {
        var winget = Path.Combine(Local, @"Microsoft\WindowsApps\winget.exe");
        Console.WriteLine("Installing Node.js LTS using Windows Package Manager...");
        if (!File.Exists(winget) || Run(winget, "install --id OpenJS.NodeJS.LTS --exact --source winget", Root) != 0)
            throw new Exception("Install Node.js LTS from https://nodejs.org/ and reopen this installer.");
        var dir = FindNode();
        if (dir == null) throw new Exception("Reopen this installer after Node.js finishes installing.");
        return dir;
    }

    private static int Main(string[] args)
    {
        try
        {
            bool check = args.Length == 1 && args[0] == "--check";
            if (args.Length != 0 && !check) throw new Exception("Usage: Substone-Setup.exe [--check]");
            Console.Title = "Substone Setup";
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("\n  Substone   /   Windows setup\n");
            Console.ResetColor();
            var node = FindNode();
            if (check && node == null) throw new Exception("Setup will need Node.js LTS.");
            if (!check)
            {
                Console.WriteLine("Close Substone before continuing. Setup will install or update the app in");
                Console.WriteLine(Root);
                Console.WriteLine("It downloads the latest Substone release via npm and GitHub.");
                Console.WriteLine("Missing tools may be installed with Windows Package Manager.");
                Console.WriteLine("Setup accepts dependency agreements. Windows may ask for approval.");
                Console.Write("Press Enter to continue or close this window to cancel. ");
                if (Console.ReadLine() == null) return 1;
                if (Directory.Exists(Root) && (File.GetAttributes(Root) & FileAttributes.ReparsePoint) != 0)
                    throw new Exception("Unexpected linked application folder.");
                Directory.CreateDirectory(Root);
                if (node == null) node = InstallNode();
            }
            var npx = Path.Combine(node, @"node_modules\npm\bin\npx-cli.js");
            var options = "\"" + npx + "\" --yes --prefer-online --registry=https://registry.npmjs.org/ substone@latest ";
            Console.WriteLine(check ? "Latest Substone installer version:" : "Checking for the latest release...");
            // A fresh working directory keeps local projects and .npmrc files out of resolution.
            var scratch = Directory.CreateDirectory(Path.Combine(Path.GetTempPath(), "substone-" + Guid.NewGuid().ToString("N")));
            int result;
            try {
                result = Run(Path.Combine(node, "node.exe"), options + (check ? "--version" : "update"), scratch.FullName, node);
            } finally {
                try { scratch.Delete(false); } catch (IOException) { }
            }
            if (result != 0) throw new Exception("Could not fetch or install Substone. Check the messages above.");
            if (check) return 0;
            if (!File.Exists(Path.Combine(App, ".substone-npm")) || !File.Exists(Path.Combine(App, "start.bat")))
                throw new Exception("Setup did not find the installed launcher.");
            Console.WriteLine("Opening Substone. Next time use the Desktop or Start menu shortcut.");
            return Run(Path.Combine(Environment.SystemDirectory, "cmd.exe"), @"/d /c .\start.bat", App, node);
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error.Message);
            Console.Error.WriteLine("If Windows blocked a file, stop and keep protection enabled.");
            if (args.Length == 0 && !Console.IsInputRedirected) {
                Console.WriteLine("Press Enter to close.");
                Console.ReadLine();
            }
            return 1;
        }
    }
}
