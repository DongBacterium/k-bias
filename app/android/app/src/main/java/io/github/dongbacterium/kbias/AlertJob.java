package io.github.dongbacterium.kbias;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class AlertJob extends JobService {

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            Alerts.check(getApplicationContext(), false);
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
