package ly.count.android.sdk.react;

import androidx.annotation.NonNull;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.views.view.ReactViewGroup;
import com.facebook.react.views.view.ReactViewManager;

/**
 * A React Native view that is one empty box in recordings. It is blocked before it is on the screen.
 */
public class SessionReplayBlockManager extends ReactViewManager {
    static final String NAME = "CountlySessionReplayBlock";

    @NonNull
    @Override
    public String getName() {
        return NAME;
    }

    @NonNull
    @Override
    public ReactViewGroup createViewInstance(@NonNull ThemedReactContext context) {
        ReactViewGroup view = super.createViewInstance(context);
        SessionReplayLibrary.blockView(view);
        return view;
    }
}
