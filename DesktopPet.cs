// Windows desktop companion, compiled by the .NET Framework included with Windows.
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;

internal sealed class DesktopPet : Window
{
    readonly string root;
    readonly Image sprite = new Image();
    readonly DispatcherTimer timer = new DispatcherTimer();
    readonly BitmapImage[][] frames = new BitmapImage[3][];
    readonly ContextMenu actions = new ContextMenu();
    int pose, frame;
    Point start;
    bool dragging;

    DesktopPet(string folder)
    {
        root = Path.GetFullPath(Path.Combine(folder, "心理应用"));
        string[] names = {"idle", "wave", "heart"};
        int[] counts = {6, 12, 10};
        for (int i = 0; i < names.Length; i++) {
            frames[i] = new BitmapImage[counts[i]];
            for (int k = 0; k < counts[i]; k++) {
                string filename = names[i]+"_"+k.ToString("00")+".png";
                var im = new BitmapImage(new Uri(Path.Combine(root,"assets","pet",filename)));
                im.Freeze();
                frames[i][k] = im;
            }
        }
        Title = "小球心事簿";
        WindowStyle = WindowStyle.None;
        ResizeMode = ResizeMode.NoResize;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        Topmost = true;
        ShowInTaskbar = true;
        ShowActivated = false;
        Cursor = Cursors.Hand;
        Width = 148;
        Height = 210;
        PositionAtHome();
        var stage = new Grid {ClipToBounds=true, Background=Brushes.Transparent};
        sprite.Stretch=Stretch.Uniform;
        sprite.VerticalAlignment=VerticalAlignment.Top;
        stage.Children.Add(sprite);
        Content = stage;

        Add("写日记", delegate { Visit("写日记.html"); });
        Add("我的日记", delegate { Visit("写日记.html#mine"); });
        Add("心情扭蛋机", delegate { Visit("写日记.html#gacha"); });
        Add("日记广场", delegate { Visit("写日记.html#public"); });
        Add("日记探险", delegate { Visit("探险模式.html"); });
        Add("专注森林", delegate { Visit("专注模式.html"); });
        Add("回到小球首页", delegate { Visit("桌宠.html"); });
        actions.Items.Add(new Separator());
        Add("比个心", delegate { Animate(2); });
        Add("放大", delegate { Scale(1.15); });
        Add("缩小", delegate { Scale(1/1.15); });
        var pin = new MenuItem {Header="始终置顶",IsCheckable=true,IsChecked=true};
        pin.Click += delegate { Topmost=pin.IsChecked; };
        actions.Items.Add(pin);
        var taskbar = new MenuItem {Header="在任务栏显示",IsCheckable=true,IsChecked=ShowInTaskbar};
        taskbar.Click += delegate { ShowInTaskbar=taskbar.IsChecked; };
        actions.Items.Add(taskbar);
        Add("退出桌宠", delegate { Close(); });
        ContextMenu=actions;
        MouseEnter += delegate { if(pose==0)Animate(1); };
        MouseLeave += delegate { if(pose==1)Animate(0); };
        MouseLeftButtonDown += delegate(object sender, MouseButtonEventArgs e){
            start=e.GetPosition(this);
            dragging=false;
            CaptureMouse();
        };
        MouseMove += delegate(object sender, MouseEventArgs e){
            if(IsMouseCaptured && e.LeftButton==MouseButtonState.Pressed)
                FollowPointer(e.GetPosition(this));
        };
        MouseLeftButtonUp += delegate(object sender, MouseButtonEventArgs e){
            if(!IsMouseCaptured)return;
            FollowPointer(e.GetPosition(this));
            ReleaseMouseCapture();
            if(!dragging)Visit("写日记.html");
        };
        KeyDown += delegate(object sender, KeyEventArgs e){
            if(e.Key==Key.Escape)Close();
            if(e.Key==Key.Enter)Visit("写日记.html");
        };
        timer.Tick += delegate {
            int n=frames[pose].Length;
            frame++;
            if(pose==2 && frame>=n){Animate(0);return;}
            frame%=2*n-2;
            sprite.Source=frames[pose][frame<n?frame:2*n-2-frame];
        };
        Closed += delegate {timer.Stop();};
        Animate(0);
    }

    // Keep the original grab point under the pointer, including the very first move.
    void FollowPointer(Point current){
        var delta=current-start;
        if(!dragging && delta.Length<5)return;
        dragging=true;
        Left+=delta.X;
        Top+=delta.Y;
    }

    void PositionAtHome(){
        var work = SystemParameters.WorkArea;
        Left = work.Right-Width-40;
        Top = work.Bottom-Height-24;
    }

    void Recall(){
        WindowState=WindowState.Normal;
        PositionAtHome();
        Activate();
        Animate(2);
    }

    void Add(string label,RoutedEventHandler click){
        var item=new MenuItem {Header=label, Padding=new Thickness(12,6,12,6)};
        item.Click+=click;
        actions.Items.Add(item);
    }

    void Scale(double factor){
        double w=Math.Max(92,Math.Min(252,Width*factor));
        double h=w*210/148;
        Left+=(Width-w)/2;Top+=Height-h;
        Width=w;Height=h;
        Animate(pose);
    }

    void Animate(int index){
        pose=index;frame=0;timer.Stop();
        sprite.Width=Width*(index==0?1.18:.85);
        sprite.Margin=new Thickness(-Width*.10, -Height*(index==0?.32:.065),-Width*.10,-Height);
        sprite.Source=frames[index][0];
        timer.Interval=TimeSpan.FromMilliseconds(index==0?340:155);
        timer.Start();
    }

    void Visit(string target){
        string[] parts=target.Split('#');
        string file=Path.Combine(root,parts[0]);
        if(!File.Exists(file)){MessageBox.Show("找不到 "+file);return;}
        var url=new Uri(file).AbsoluteUri+(parts.Length>1?"#"+parts[1]:"");
        try {
            Process.Start(new ProcessStartInfo(parts.Length==1?file:url){ UseShellExecute=true });
        } catch(System.ComponentModel.Win32Exception) {
            MessageBox.Show("请先用浏览器打开 "+file+"，并设置 HTML 默认打开方式。","小球心事簿");
        }
    }

    [STAThread] public static int Main(string[] args){
        // An unpacked copy can start directly, without a machine-specific shortcut.
        bool check=Array.IndexOf(args,"--check")>=0;
        string folder=args.Length==0 || args[0]=="--check"
            ? AppDomain.CurrentDomain.BaseDirectory : args[0];
        bool unique;
        // A second launch brings the same pet back, even if it was dragged off screen.
        using (var recall=new EventWaitHandle(false,EventResetMode.AutoReset,
                                              "Local\\XiaoQiuDiaryDesktopPetRecall",out unique)) {
            if(!unique && !check){recall.Set();return 0;}
            try {
                var pet=new DesktopPet(folder);
                if(check){
                    var origin=new Point(pet.Left,pet.Top);
                    pet.start=new Point(70,70);
                    pet.FollowPointer(new Point(72,71));
                    if(pet.dragging || pet.Left!=origin.X || pet.Top!=origin.Y)return 4;
                    pet.FollowPointer(new Point(40,45));
                    if(!pet.dragging || pet.Left!=origin.X-30 || pet.Top!=origin.Y-25)return 5;
                    pet.PositionAtHome();
                    if(pet.Left!=origin.X || pet.Top!=origin.Y)return 6;
                    for(int i=0;i<3;i++){
                        pet.Animate(i);
                        foreach(var image in pet.frames[i]){
                            if(image.PixelWidth!=224 || image.PixelHeight!=430)return 2;
                        }
                        var size=new Size(pet.Width,pet.Height);
                        var content=(Grid)pet.Content;
                        content.Measure(size);
                        content.Arrange(new Rect(size));
                        var bitmap=new RenderTargetBitmap(148,210,96,96,PixelFormats.Pbgra32);
                        bitmap.Render(content);
                        var pixels=new byte[148*210*4];
                        bitmap.CopyPixels(pixels,148*4,0);
                        int opaque=0;
                        for(int j=3;j<pixels.Length;j+=4)if(pixels[j]>128)opaque++;
                        if(opaque<4000 || opaque>27000)return 3;
                    }
                    pet.Close();return 0;
                }
                var handle=ThreadPool.RegisterWaitForSingleObject(recall,delegate {
                    pet.Dispatcher.BeginInvoke(new Action(pet.Recall));
                },null,Timeout.Infinite,false);
                try {return new Application().Run(pet);}
                finally {handle.Unregister(null);}
            }catch(Exception error){
                if(!check)MessageBox.Show(error.Message,"小球心事簿");
                return 1;
            }
        }
    }
}
